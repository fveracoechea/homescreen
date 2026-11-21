import { createFetch } from "@better-fetch/fetch";
import { z } from "zod";
import {
  catalogOutput,
  catalogQuery,
  filmParams,
  filmQuery,
  filmOutput,
  discoveryQuery,
  discoveryOutput,
} from "@homescreen/contracts/media-catalog/schemas";
import { fetchSchema } from "../../lib/fetch-schema";
import { Http } from "../http/main";
import { card, detail } from "./normalize";
import { discovery } from "./discovery";

export interface MediaSettings {
  readonly token: string;
  readonly origin?: string;
}
interface CatalogInput {
  settings: MediaSettings;
  category: z.input<typeof catalogQuery>["category"];
  signal: AbortSignal;
}
interface FilmInput {
  settings: MediaSettings;
  id: string;
  region?: string;
  signal: AbortSignal;
}

function prepare(settings: MediaSettings) {
  const token = z.string().min(1).parse(settings.token);
  const origin = settings.origin ?? "https://api.themoviedb.org";
  if (origin !== "https://api.themoviedb.org" && !/^http:\/\/127\.0\.0\.1:\d+$/.test(origin))
    throw new Error("Invalid media origin");
  const client = createFetch({
    baseURL: origin,
    schema: fetchSchema,
    throw: true,
    retry: 0,
    headers: { authorization: `Bearer ${token}` },
    customFetchImpl: Http.createTransport({
      origin,
      totalMs: 5000,
      bodyMs: 3000,
      maxSuccessBytes: 1048576,
    }),
  });
  return { client, token, cache: new Map<string, { until: number; value: unknown }>() };
}

// One immutable listener configuration owns its client and cache without retaining stopped listeners.
const runtimes = new WeakMap<MediaSettings, ReturnType<typeof prepare>>();

async function read<T>(
  settings: MediaSettings,
  key: string,
  signal: AbortSignal,
  schema: z.ZodType<T>,
  load: (client: ReturnType<typeof prepare>["client"]) => Promise<T>,
): Promise<T> {
  signal.throwIfAborted();
  let runtime = runtimes.get(settings);
  if (!runtime) {
    runtime = prepare(settings);
    runtimes.set(settings, runtime);
  }
  const { cache, client, token } = runtime;
  const existing = cache.get(key);
  if (existing && existing.until > Date.now()) return schema.parse(existing.value);
  const value = await load(client);
  signal.throwIfAborted();
  if (JSON.stringify(value).includes(token)) throw new Error("Invalid media response");
  if (cache.size >= 64) cache.delete(cache.keys().next().value ?? "");
  cache.set(key, { until: Date.now() + 120000, value });
  return structuredClone(value);
}

export const MediaCatalog = {
  discovery(
    input: z.input<typeof discoveryQuery> & { settings: MediaSettings; signal: AbortSignal },
  ) {
    const { settings, signal, ...filters } = input;
    const query = discoveryQuery.parse(filters);
    return read(settings, `discovery:${JSON.stringify(query)}`, signal, discoveryOutput, (client) =>
      discovery(client, {
        ...query,
        signal: AbortSignal.any([signal, AbortSignal.timeout(8000)]),
      }),
    );
  },
  catalog(input: CatalogInput) {
    const { category } = catalogQuery.parse({ category: input.category });
    return read(
      input.settings,
      `catalog:${category}`,
      input.signal,
      catalogOutput,
      async (client) => {
        const data =
          category === "trending"
            ? await client("@get/3/trending/movie/:time_window", {
                params: { time_window: "week" },
                query: { language: "en-US" },
                signal: input.signal,
              })
            : await client("@get/3/movie/popular", {
                query: { language: "en-US", page: 1 },
                signal: input.signal,
              });
        if (!data.results) throw new Error("Missing catalog results");
        return catalogOutput.parse({
          source: "live",
          items: data.results
            .filter((item) => item.adult !== true)
            .slice(0, 20)
            .map(card),
        });
      },
    );
  },
  film(input: FilmInput) {
    const { id } = filmParams.parse({ id: input.id });
    const { region } = filmQuery.parse({ region: input.region });
    return read(
      input.settings,
      `film:${id}:${region}`,
      input.signal,
      filmOutput,
      async (client) => {
        const options = {
          params: { movie_id: Number(id) },
          query: { language: "en-US" },
          signal: input.signal,
        };
        const [film, credits, videos, providers] = await Promise.all([
          client("@get/3/movie/:movie_id", options),
          client("@get/3/movie/:movie_id/credits", options),
          client("@get/3/movie/:movie_id/videos", options),
          client("@get/3/movie/:movie_id/watch/providers", {
            params: options.params,
            signal: input.signal,
          }),
        ]);
        if (film.id !== Number(id) || film.adult === true) throw new Error("Invalid film");
        if (!credits.cast || !credits.crew || !videos.results || !providers.results)
          throw new Error("Incomplete film details");
        return detail({ film, credits, videos, providers, region });
      },
    );
  },
};

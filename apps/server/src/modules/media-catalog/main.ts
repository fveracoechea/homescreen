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

interface Settings {
  token: string;
  origin?: string;
}
interface CatalogInput {
  category: z.input<typeof catalogQuery>["category"];
  signal: AbortSignal;
}
interface FilmInput {
  id: string;
  region?: string;
  signal: AbortSignal;
}

export const MediaCatalog = {
  create(input: Settings) {
    const token = z.string().min(1).parse(input.token);
    const origin = input.origin ?? "https://api.themoviedb.org";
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
    const cache = new Map<string, { until: number; value: unknown }>();
    async function read<T>(
      key: string,
      signal: AbortSignal,
      schema: z.ZodType<T>,
      load: () => Promise<T>,
    ): Promise<T> {
      signal.throwIfAborted();
      const existing = cache.get(key);
      if (existing && existing.until > Date.now()) return schema.parse(existing.value);
      const value = await load();
      signal.throwIfAborted();
      if (JSON.stringify(value).includes(token)) throw new Error("Invalid media response");
      if (cache.size >= 64) cache.delete(cache.keys().next().value ?? "");
      cache.set(key, { until: Date.now() + 120000, value });
      return structuredClone(value);
    }
    return {
      discovery(input: z.input<typeof discoveryQuery> & { signal: AbortSignal }) {
        const { signal, ...filters } = input;
        const query = discoveryQuery.parse(filters);
        return read(`discovery:${JSON.stringify(query)}`, signal, discoveryOutput, () =>
          discovery(client, {
            ...query,
            signal: AbortSignal.any([signal, AbortSignal.timeout(8000)]),
          }),
        );
      },
      catalog(input: CatalogInput) {
        const { category } = catalogQuery.parse({ category: input.category });
        return read(`catalog:${category}`, input.signal, catalogOutput, async () => {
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
        });
      },
      film(input: FilmInput) {
        const { id } = filmParams.parse({ id: input.id });
        const { region } = filmQuery.parse({ region: input.region });
        return read(`film:${id}:${region}`, input.signal, filmOutput, async () => {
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
        });
      },
    };
  },
};

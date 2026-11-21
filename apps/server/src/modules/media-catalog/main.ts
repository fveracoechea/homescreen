import { z } from "zod";
import {
  catalogOutput,
  catalogQuery,
  filmParams,
  filmQuery,
  discoveryQuery,
} from "@homescreen/contracts/media-catalog/schemas";
import { Tmdb } from "../tmdb/main";
import { card, detail } from "./normalize";
import { discovery } from "./discovery";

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
  discovery(input: z.input<typeof discoveryQuery> & { signal: AbortSignal }) {
    const { signal, ...filters } = input;
    const query = discoveryQuery.parse(filters);
    return discovery({
      ...query,
      signal: AbortSignal.any([signal, AbortSignal.timeout(8000)]),
    });
  },
  async catalog(input: CatalogInput) {
    const { category } = catalogQuery.parse({ category: input.category });
    const data =
      category === "trending"
        ? await Tmdb.fetch("@get/3/trending/movie/:time_window", {
            params: { time_window: "week" },
            query: { language: "en-US" },
            signal: input.signal,
          })
        : await Tmdb.fetch("@get/3/movie/popular", {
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
  async film(input: FilmInput) {
    const { id } = filmParams.parse({ id: input.id });
    const { region } = filmQuery.parse({ region: input.region });
    const options = {
      params: { movie_id: Number(id) },
      query: { language: "en-US" },
      signal: input.signal,
    };
    const [film, credits, videos, providers] = await Promise.all([
      Tmdb.fetch("@get/3/movie/:movie_id", options),
      Tmdb.fetch("@get/3/movie/:movie_id/credits", options),
      Tmdb.fetch("@get/3/movie/:movie_id/videos", options),
      Tmdb.fetch("@get/3/movie/:movie_id/watch/providers", {
        params: options.params,
        signal: input.signal,
      }),
    ]);
    if (film.id !== Number(id) || film.adult === true) throw new Error("Invalid film");
    if (!credits.cast || !credits.crew || !videos.results || !providers.results)
      throw new Error("Incomplete film details");
    return detail({ film, credits, videos, providers, region });
  },
};

import type { ExploreInput } from "@homescreen/contracts/media/main";
import { Effect } from "effect";
import { english, type TmdbRead } from "./read";
import {
  DiscoverMovieResponse,
  DiscoverTvResponse,
  SearchMovieResponse,
  SearchTvResponse,
} from "./v3.generated";

type Input = Omit<typeof ExploreInput.Type, "page"> & { page: number; releasedThrough: string };

export function explore(read: TmdbRead) {
  return Effect.fn("Tmdb.explore")(function* (input: Input) {
    const { kind, query, genre, sort, page, releasedThrough } = input;
    const common = { ...english, include_adult: false, page };
    if (query) {
      return yield* read({
        operation: "title-search",
        path: `/3/search/${kind}`,
        schema: kind === "movie" ? SearchMovieResponse : SearchTvResponse,
        urlParams: { ...common, query },
      });
    }
    const releaseField = kind === "movie" ? "primary_release_date" : "first_air_date";
    const field = {
      popularity: "popularity",
      rating: "vote_average",
      newest: releaseField,
    };
    return yield* read({
      operation: "title-browse",
      path: `/3/discover/${kind}`,
      schema: kind === "movie" ? DiscoverMovieResponse : DiscoverTvResponse,
      urlParams: {
        ...common,
        [`${releaseField}.lte`]: releasedThrough,
        sort_by: `${field[sort]}.desc`,
        ...(genre ? { with_genres: genre } : {}),
      },
    });
  });
}

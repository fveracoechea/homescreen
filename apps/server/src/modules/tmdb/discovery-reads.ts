import { Effect } from "effect";
import type { DiscoveryInput } from "@homescreen/contracts/media/main";
import {
  DiscoverMovieResponse,
  MovieNowPlayingListResponse,
  MoviePopularListResponse,
  TrendingAllResponse,
  TvSeriesOnTheAirListResponse,
} from "./v3.generated";
import type { TmdbError } from "./errors";
import { english, englishPageOne, type TmdbRead } from "./read";

type Region = NonNullable<(typeof DiscoveryInput.Type)["region"]>;

interface AvailableMoviesInput {
  region: Region;
  category: "rent" | "streaming";
}

export interface DiscoveryReads {
  readonly trendingWeek: Effect.Effect<typeof TrendingAllResponse.Type, TmdbError>;
  readonly onTheAir: Effect.Effect<typeof TvSeriesOnTheAirListResponse.Type, TmdbError>;
  readonly popular: Effect.Effect<typeof MoviePopularListResponse.Type, TmdbError>;
  inTheaters(region: Region): Effect.Effect<typeof MovieNowPlayingListResponse.Type, TmdbError>;
  availableMovies(
    input: AvailableMoviesInput,
  ): Effect.Effect<typeof DiscoverMovieResponse.Type, TmdbError>;
}

export function discoveryReads(read: TmdbRead) {
  return {
    trendingWeek: read({
      schema: TrendingAllResponse,
      operation: "trending-week",
      path: "/3/trending/all/week",
      urlParams: english,
    }).pipe(Effect.withSpan("Tmdb.discovery.trendingWeek")),
    onTheAir: read({
      schema: TvSeriesOnTheAirListResponse,
      operation: "tv-on-the-air",
      path: "/3/tv/on_the_air",
      urlParams: englishPageOne,
    }).pipe(Effect.withSpan("Tmdb.discovery.onTheAir")),
    popular: read({
      schema: MoviePopularListResponse,
      operation: "movie-popular",
      path: "/3/movie/popular",
      urlParams: englishPageOne,
    }).pipe(Effect.withSpan("Tmdb.discovery.popular")),
    inTheaters: Effect.fn("Tmdb.discovery.inTheaters")((region: Region) =>
      read({
        schema: MovieNowPlayingListResponse,
        operation: "movies-in-theaters",
        path: "/3/movie/now_playing",
        urlParams: { ...englishPageOne, region },
      }),
    ),
    availableMovies: Effect.fn("Tmdb.discovery.availableMovies")((input: AvailableMoviesInput) => {
      const { region, category } = input;
      return read({
        schema: DiscoverMovieResponse,
        operation: "movies-available",
        path: "/3/discover/movie",
        urlParams: {
          ...englishPageOne,
          sort_by: "popularity.desc",
          include_adult: false,
          watch_region: region,
          with_watch_monetization_types: category === "rent" ? "rent" : "flatrate",
        },
      });
    }),
  } satisfies DiscoveryReads;
}

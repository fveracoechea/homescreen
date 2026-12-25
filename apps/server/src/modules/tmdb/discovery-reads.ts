import { Cache, Effect } from "effect";
import type { DiscoveryInput } from "@homescreen/contracts/media/main";
import {
  DiscoverMovieResponse,
  MovieNowPlayingListResponse,
  MoviePopularListResponse,
  MovieVideosResponse,
  TrendingAllResponse,
  TvSeriesOnTheAirListResponse,
  TvSeriesVideosResponse,
} from "./v3.generated";
import type { TmdbError } from "./errors";
import { english, englishPageOne, type TmdbRead } from "./read";

type Region = NonNullable<(typeof DiscoveryInput.Type)["region"]>;

export interface DiscoveryReads {
  readonly trendingWeek: Effect.Effect<typeof TrendingAllResponse.Type, TmdbError>;
  readonly onTheAir: Effect.Effect<typeof TvSeriesOnTheAirListResponse.Type, TmdbError>;
  readonly popular: Effect.Effect<typeof MoviePopularListResponse.Type, TmdbError>;
  inTheaters(region: Region): Effect.Effect<typeof MovieNowPlayingListResponse.Type, TmdbError>;
  availableMovies(
    region: Region,
    category: "rent" | "streaming",
  ): Effect.Effect<typeof DiscoverMovieResponse.Type, TmdbError>;
  movieVideos(id: number): Effect.Effect<typeof MovieVideosResponse.Type, TmdbError>;
  tvVideos(id: number): Effect.Effect<typeof TvSeriesVideosResponse.Type, TmdbError>;
}

const videoCacheOptions = { capacity: 32, timeToLive: () => 0 };

export const discoveryReads = Effect.fnUntraced(function* (read: TmdbRead) {
  const movies = yield* Cache.makeWith(
    (id: number) => read(MovieVideosResponse, { operation: "movie-videos", id }),
    videoCacheOptions,
  );
  const shows = yield* Cache.makeWith(
    (id: number) => read(TvSeriesVideosResponse, { operation: "tv-videos", id }),
    videoCacheOptions,
  );
  return {
    trendingWeek: read(TrendingAllResponse, {
      operation: "trending-week",
      path: "/3/trending/all/week",
      urlParams: english,
    }).pipe(Effect.withSpan("Tmdb.discovery.trendingWeek")),
    onTheAir: read(TvSeriesOnTheAirListResponse, {
      operation: "tv-on-the-air",
      path: "/3/tv/on_the_air",
      urlParams: englishPageOne,
    }).pipe(Effect.withSpan("Tmdb.discovery.onTheAir")),
    popular: read(MoviePopularListResponse, {
      operation: "movie-popular",
      path: "/3/movie/popular",
      urlParams: englishPageOne,
    }).pipe(Effect.withSpan("Tmdb.discovery.popular")),
    inTheaters: Effect.fn("Tmdb.discovery.inTheaters")((region: Region) =>
      read(MovieNowPlayingListResponse, {
        operation: "movies-in-theaters",
        path: "/3/movie/now_playing",
        urlParams: { ...englishPageOne, region },
      }),
    ),
    availableMovies: Effect.fn("Tmdb.discovery.availableMovies")(
      (region: Region, category: "rent" | "streaming") =>
        read(DiscoverMovieResponse, {
          operation: "movies-available",
          path: "/3/discover/movie",
          urlParams: {
            ...englishPageOne,
            sort_by: "popularity.desc",
            include_adult: false,
            watch_region: region,
            with_watch_monetization_types: category === "rent" ? "rent" : "flatrate",
          },
        }),
    ),
    movieVideos: Effect.fn("Tmdb.discovery.movieVideos")((id: number) => Cache.get(movies, id)),
    tvVideos: Effect.fn("Tmdb.discovery.tvVideos")((id: number) => Cache.get(shows, id)),
  } satisfies DiscoveryReads;
});

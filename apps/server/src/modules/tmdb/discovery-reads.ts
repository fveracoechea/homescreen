import type { Effect } from "effect";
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

export function discoveryReads(read: TmdbRead): DiscoveryReads {
  return {
    trendingWeek: read(TrendingAllResponse, "/3/trending/all/week", english),
    onTheAir: read(TvSeriesOnTheAirListResponse, "/3/tv/on_the_air", englishPageOne),
    popular: read(MoviePopularListResponse, "/3/movie/popular", englishPageOne),
    inTheaters: (region) =>
      read(MovieNowPlayingListResponse, "/3/movie/now_playing", { ...englishPageOne, region }),
    availableMovies: (region, category) =>
      read(DiscoverMovieResponse, "/3/discover/movie", {
        ...englishPageOne,
        sort_by: "popularity.desc",
        include_adult: false,
        watch_region: region,
        with_watch_monetization_types: category === "rent" ? "rent" : "flatrate",
      }),
    movieVideos: (id) => read(MovieVideosResponse, `/3/movie/${id}/videos`, english),
    tvVideos: (id) => read(TvSeriesVideosResponse, `/3/tv/${id}/videos`, english),
  };
}

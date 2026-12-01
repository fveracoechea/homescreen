import { Effect, Schema } from "effect";
import { HttpClient, HttpClientResponse } from "effect/http";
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
import { TmdbError } from "./errors";

const language = "en-US";
const pageOne = { language, page: 1 };
type Region = NonNullable<(typeof DiscoveryInput.Type)["region"]>;

export function discoveryReads(client: HttpClient.HttpClient) {
  function read<S extends Schema.Decoder<unknown, never>>(
    schema: S,
    path: string,
    urlParams: Record<string, string | number | boolean>,
  ) {
    return client.get(path, { urlParams }).pipe(
      Effect.flatMap(HttpClientResponse.schemaBodyJson(schema)),
      Effect.timeout("5 seconds"),
      Effect.mapError(
        (cause) =>
          new TmdbError({ reason: Schema.isSchemaError(cause) ? "invalid-response" : cause._tag }),
      ),
    );
  }

  return {
    trendingWeek: read(TrendingAllResponse, "/3/trending/all/week", { language }),
    onTheAir: read(TvSeriesOnTheAirListResponse, "/3/tv/on_the_air", pageOne),
    popular: read(MoviePopularListResponse, "/3/movie/popular", pageOne),
    inTheaters: (region: Region) =>
      read(MovieNowPlayingListResponse, "/3/movie/now_playing", { ...pageOne, region }),
    availableMovies: (region: Region, category: "rent" | "streaming") =>
      read(DiscoverMovieResponse, "/3/discover/movie", {
        ...pageOne,
        sort_by: "popularity.desc",
        include_adult: false,
        watch_region: region,
        with_watch_monetization_types: category === "rent" ? "rent" : "flatrate",
      }),
    movieVideos: (id: number) => read(MovieVideosResponse, `/3/movie/${id}/videos`, { language }),
    tvVideos: (id: number) => read(TvSeriesVideosResponse, `/3/tv/${id}/videos`, { language }),
  };
}

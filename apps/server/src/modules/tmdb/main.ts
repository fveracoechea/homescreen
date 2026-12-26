import { Context, Layer, type Effect } from "effect";
import { FetchHttpClient } from "effect/http";
import type { DiscoveryReads } from "./discovery-reads";
import type { explore } from "./explore";
import type { TmdbError, TmdbFilmNotFound, TmdbShowNotFound } from "./errors";
import { make } from "./make";
import type {
  MovieCreditsResponse,
  MovieDetailsResponse,
  MoviePopularListResponse,
  MovieReleaseDatesResponse,
  MovieVideosResponse,
  MovieWatchProvidersResponse,
  TrendingAllResponse,
  TrendingMoviesResponse,
  TvSeriesAggregateCreditsResponse,
  TvSeriesContentRatingsResponse,
  TvSeriesDetailsResponse,
  TvSeriesVideosResponse,
  TvSeriesWatchProvidersResponse,
} from "./v3.generated";

export { TmdbError, TmdbFilmNotFound, TmdbShowNotFound } from "./errors";

export type {
  MovieCreditsResponse,
  MovieDetailsResponse,
  MovieReleaseDatesResponse,
  MovieVideosResponse,
  MovieWatchProvidersResponse,
} from "./v3.generated";

interface FilmResponses {
  film: typeof MovieDetailsResponse.Type;
  credits: typeof MovieCreditsResponse.Type;
  videos: typeof MovieVideosResponse.Type;
  providers: typeof MovieWatchProvidersResponse.Type;
  releases: typeof MovieReleaseDatesResponse.Type | null;
}

interface ShowResponses {
  show: typeof TvSeriesDetailsResponse.Type;
  credits: typeof TvSeriesAggregateCreditsResponse.Type;
  videos: typeof TvSeriesVideosResponse.Type;
  providers: typeof TvSeriesWatchProvidersResponse.Type;
  certifications: typeof TvSeriesContentRatingsResponse.Type | null;
}

interface VideoReads {
  movie(id: number): Effect.Effect<typeof MovieVideosResponse.Type, TmdbError>;
  show(id: number): Effect.Effect<typeof TvSeriesVideosResponse.Type, TmdbError>;
}

export interface TmdbShape {
  readonly explore: ReturnType<typeof explore>;
  readonly trendingToday: Effect.Effect<typeof TrendingAllResponse.Type, TmdbError>;
  readonly discovery: DiscoveryReads;
  readonly videos: VideoReads;
  readonly catalog: (
    category: "trending" | "popular",
  ) => Effect.Effect<
    typeof TrendingMoviesResponse.Type | typeof MoviePopularListResponse.Type,
    TmdbError
  >;
  film(id: number): Effect.Effect<FilmResponses, TmdbError | TmdbFilmNotFound>;
  show(id: number): Effect.Effect<ShowResponses, TmdbError | TmdbShowNotFound>;
}

export class Tmdb extends Context.Service<Tmdb, TmdbShape>()("homescreen/modules/tmdb/Tmdb") {
  static readonly layer = Layer.effect(this, make).pipe(Layer.provide(FetchHttpClient.layer));
}

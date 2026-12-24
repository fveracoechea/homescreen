import { Context, Layer, type Effect } from "effect";
import { FetchHttpClient } from "effect/http";
import type { DiscoveryReads } from "./discovery-reads";
import type { TmdbError } from "./errors";
import type { FilmReads } from "./film";
import { make } from "./make";
import type { ShowReads } from "./show";
import type {
  MoviePopularListResponse,
  TrendingAllResponse,
  TrendingMoviesResponse,
} from "./v3.generated";

export { TmdbError, TmdbFilmNotFound, TmdbShowNotFound } from "./errors";

export type {
  MovieCreditsResponse,
  MovieDetailsResponse,
  MovieReleaseDatesResponse,
  MovieVideosResponse,
  MovieWatchProvidersResponse,
} from "./v3.generated";

export interface TmdbShape extends FilmReads, ShowReads {
  readonly trendingToday: Effect.Effect<typeof TrendingAllResponse.Type, TmdbError>;
  readonly discovery: DiscoveryReads;
  readonly catalog: (
    category: "trending" | "popular",
  ) => Effect.Effect<
    typeof TrendingMoviesResponse.Type | typeof MoviePopularListResponse.Type,
    TmdbError
  >;
}

export class Tmdb extends Context.Service<Tmdb, TmdbShape>()("homescreen/modules/tmdb/Tmdb") {
  static readonly layer = Layer.effect(this, make).pipe(Layer.provide(FetchHttpClient.layer));
}

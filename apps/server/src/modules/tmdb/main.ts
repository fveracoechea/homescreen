import { Config, Context, Effect, flow, Layer, Schema } from "effect";
import { FetchHttpClient, HttpClient, HttpClientRequest } from "effect/http";
import { filmReads, type FilmReads } from "./film";
import { english, makeRead } from "./read";
import { showReads, type ShowReads } from "./show";
import {
  MoviePopularListResponse,
  TrendingAllResponse,
  TrendingMoviesResponse,
} from "./v3.generated";
import { discoveryReads, type DiscoveryReads } from "./discovery-reads";

import type { TmdbError } from "./errors";

export { TmdbError } from "./errors";

export type {
  MovieCreditsResponse,
  MovieDetailsResponse,
  MovieReleaseDatesResponse,
  MovieVideosResponse,
  MovieWatchProvidersResponse,
} from "./v3.generated";

export class Tmdb extends Context.Service<
  Tmdb,
  {
    readonly trendingToday: Effect.Effect<typeof TrendingAllResponse.Type, TmdbError>;
    readonly discovery: DiscoveryReads;
    catalog(
      category: "trending" | "popular",
    ): Effect.Effect<
      typeof TrendingMoviesResponse.Type | typeof MoviePopularListResponse.Type,
      TmdbError
    >;
  } & FilmReads &
    ShowReads
>()("@homescreen/server/tmdb/main/Tmdb") {
  static readonly layer = Layer.effect(
    Tmdb,
    Effect.gen(function* () {
      const token = yield* Config.schema(
        Schema.Redacted(Schema.NonEmptyString),
        "TMDB_API_ACCESS_TOKEN",
      );
      const client = (yield* HttpClient.HttpClient).pipe(
        HttpClient.mapRequest(
          flow(
            HttpClientRequest.prependUrl("https://api.themoviedb.org"),
            HttpClientRequest.bearerToken(token),
          ),
        ),
        HttpClient.filterStatusOk,
      );
      const read = makeRead(client);
      const discovery = discoveryReads(read);
      const trendingToday = read(TrendingAllResponse, "/3/trending/all/day", english).pipe(
        Effect.withSpan("Tmdb.trendingToday"),
      );
      const catalog = Effect.fn("Tmdb.catalog")(function* (category: "trending" | "popular") {
        return yield* category === "popular"
          ? discovery.popular
          : read(TrendingMoviesResponse, "/3/trending/movie/week", english);
      });
      return Tmdb.of({
        trendingToday,
        catalog,
        discovery,
        ...filmReads(read),
        ...showReads(read),
      });
    }),
  ).pipe(Layer.provide(FetchHttpClient.layer));
}

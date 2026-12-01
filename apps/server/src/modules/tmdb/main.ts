import { createFetch, createSchema } from "@better-fetch/fetch";
import { mediaRoutes } from "@homescreen/contracts/tmdb/schemas";
import { Config, Context, Effect, flow, Layer, Schema } from "effect";
import { FetchHttpClient, HttpClient, HttpClientRequest, HttpClientResponse } from "effect/http";
import { Env } from "../../env";
import { filmRequests } from "./film";
import { showReads, type ShowReads } from "./show";
import {
  MoviePopularListResponse,
  TrendingAllResponse,
  TrendingMoviesResponse,
} from "./v3.generated";
import { discoveryReads } from "./discovery-reads";

import { TmdbError } from "./errors";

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
    readonly discovery: ReturnType<typeof discoveryReads>;
    catalog(
      category: "trending" | "popular",
    ): Effect.Effect<
      typeof TrendingMoviesResponse.Type | typeof MoviePopularListResponse.Type,
      TmdbError
    >;
  } & ReturnType<typeof filmRequests> &
    ShowReads
>()("@homescreen/server/tmdb/main/Tmdb") {
  static readonly fetch = createFetch({
    baseURL: "https://api.themoviedb.org",
    auth: { type: "Bearer", token: Env.TMDB_API_ACCESS_TOKEN },
    schema: createSchema(mediaRoutes, { strict: true }),
    throw: true,
    retry: 0,
    timeout: 5000,
  });

  static readonly layer = Layer.effect(
    Tmdb,
    Effect.gen(function* () {
      const token = yield* Config.Redacted("TMDB_API_ACCESS_TOKEN");
      const client = (yield* HttpClient.HttpClient).pipe(
        HttpClient.mapRequest(
          flow(
            HttpClientRequest.prependUrl("https://api.themoviedb.org"),
            HttpClientRequest.bearerToken(token),
          ),
        ),
        HttpClient.filterStatusOk,
      );
      const trendingToday = Effect.gen(function* () {
        const response = yield* client.get("/3/trending/all/day", {
          urlParams: { language: "en-US" },
        });
        return yield* HttpClientResponse.schemaBodyJson(TrendingAllResponse)(response);
      }).pipe(
        Effect.withSpan("Tmdb.trendingToday"),
        Effect.timeout("5 seconds"),
        Effect.mapError(
          (cause) =>
            new TmdbError({
              reason: Schema.isSchemaError(cause) ? "invalid-response" : cause._tag,
            }),
        ),
      );
      const catalog = Effect.fn("Tmdb.catalog")(
        function* (category: "trending" | "popular") {
          if (category === "popular") {
            const response = yield* client.get("/3/movie/popular", {
              urlParams: { language: "en-US", page: 1 },
            });
            return yield* HttpClientResponse.schemaBodyJson(MoviePopularListResponse)(response);
          }
          const response = yield* client.get("/3/trending/movie/week", {
            urlParams: { language: "en-US" },
          });
          return yield* HttpClientResponse.schemaBodyJson(TrendingMoviesResponse)(response);
        },
        Effect.timeout("5 seconds"),
        Effect.mapError(
          (cause) =>
            new TmdbError({
              reason: Schema.isSchemaError(cause) ? "invalid-response" : cause._tag,
            }),
        ),
      );
      return Tmdb.of({
        trendingToday,
        catalog,
        discovery: discoveryReads(client),
        ...filmRequests(client),
        ...showReads(client),
      });
    }),
  ).pipe(Layer.provide(FetchHttpClient.layer));
}

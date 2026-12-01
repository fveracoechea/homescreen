import { createFetch, createSchema } from "@better-fetch/fetch";
import { mediaRoutes } from "@homescreen/contracts/tmdb/schemas";
import { Config, Context, Effect, flow, Layer, Schema } from "effect";
import { FetchHttpClient, HttpClient, HttpClientRequest, HttpClientResponse } from "effect/http";
import { Env } from "../../env";
import { TrendingAllResponse } from "./v3.generated";
import { filmRequests } from "./film";

import { TmdbError } from "./errors";

export { TmdbError } from "./errors";

export type {
  MovieCreditsResponse,
  MovieDetailsResponse,
  MovieReleaseDatesResponse,
  MovieVideosResponse,
  MovieWatchProvidersResponse,
} from "./film.generated";

export class Tmdb extends Context.Service<
  Tmdb,
  {
    readonly trendingToday: Effect.Effect<typeof TrendingAllResponse.Type, TmdbError>;
  } & ReturnType<typeof filmRequests>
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
      return Tmdb.of({ trendingToday, ...filmRequests(client) });
    }),
  ).pipe(Layer.provide(FetchHttpClient.layer));
}

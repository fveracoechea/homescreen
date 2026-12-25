import { Effect, type Schema } from "effect";
import { HttpClient, HttpClientResponse } from "effect/http";
import { makeProviderCooldown } from "../../lib/provider-cooldown";
import { classifyProviderFailure } from "../../lib/provider-failure";
import { TmdbError } from "./errors";
import { makeReadMetrics } from "./read-metrics";

export const english = { language: "en-US" };

export const englishPageOne = { ...english, page: 1 };

type ReadOperation =
  | "trending-today"
  | "trending-week"
  | "trending-movies"
  | "tv-on-the-air"
  | "movie-popular"
  | "movies-in-theaters"
  | "movies-available"
  | "movie-details"
  | "movie-credits"
  | "movie-providers"
  | "movie-release-dates"
  | "tv-details"
  | "tv-credits"
  | "tv-providers"
  | "tv-content-ratings";

interface ReadInput {
  readonly operation: ReadOperation;
  readonly path: string;
  readonly urlParams?: Record<string, string | number | boolean>;
}

interface VideoInput {
  readonly operation: "movie-videos" | "tv-videos";
  readonly id: number;
}

export interface TmdbRead {
  <S extends Schema.ConstraintDecoder<unknown, never>>(
    schema: S,
    input: ReadInput | VideoInput,
  ): Effect.Effect<S["Type"], TmdbError>;
}

export const makeRead = Effect.fnUntraced(function* (client: HttpClient.HttpClient) {
  const scopedClient = HttpClient.withScope(client);
  const cooldown = makeProviderCooldown();
  const { measure, startReporting } = makeReadMetrics();
  yield* startReporting;
  const read: TmdbRead = (schema, input) => {
    const { operation } = input;
    const kind = operation === "movie-videos" ? "movie" : "tv";
    const path = "id" in input ? `/3/${kind}/${input.id}/videos` : input.path;
    const urlParams = "id" in input ? english : input.urlParams;
    const videoKey = "id" in input ? `${kind}:${input.id}:${english.language}` : undefined;
    const request = measure({
      operation,
      videoKey,
      request: (recordStatus) =>
        scopedClient.get(path, urlParams ? { urlParams } : undefined).pipe(
          Effect.tap(({ status }) => recordStatus(status)),
          Effect.tap(cooldown.observe),
          Effect.flatMap(HttpClientResponse.filterStatusOk),
          Effect.flatMap(HttpClientResponse.schemaBodyJson(schema)),
          Effect.scoped,
          Effect.timeout("5 seconds"),
          Effect.provideService(HttpClient.TracerDisabledWhen, () => true),
        ),
    }).pipe(Effect.mapError(classifyProviderFailure));
    return cooldown.check.pipe(
      Effect.andThen(request),
      Effect.mapError((cause) => new TmdbError(cause)),
    );
  };
  return read;
});

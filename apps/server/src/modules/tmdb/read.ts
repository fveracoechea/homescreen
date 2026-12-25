import { Effect, Schema } from "effect";
import { HttpClient, HttpClientResponse } from "effect/http";
import { TmdbError } from "./errors";

export const english = { language: "en-US" };

export const englishPageOne = { ...english, page: 1 };

export interface TmdbRead {
  <S extends Schema.ConstraintDecoder<unknown, never>>(
    schema: S,
    path: string,
    urlParams?: Record<string, string | number | boolean>,
  ): Effect.Effect<S["Type"], TmdbError>;
}

export function makeRead(client: HttpClient.HttpClient): TmdbRead {
  const scopedClient = client.pipe(HttpClient.withScope, HttpClient.filterStatusOk);
  return (schema, path, urlParams) =>
    scopedClient.get(path, urlParams ? { urlParams } : undefined).pipe(
      Effect.flatMap(HttpClientResponse.schemaBodyJson(schema)),
      Effect.scoped,
      Effect.timeout("5 seconds"),
      Effect.mapError((cause) => {
        if (Schema.isSchemaError(cause)) return new TmdbError({ reason: "invalid-response" });
        if (cause._tag === "HttpClientError" && cause.reason._tag === "StatusCodeError") {
          return new TmdbError({ reason: cause._tag, status: cause.reason.response.status });
        }
        return new TmdbError({ reason: cause._tag });
      }),
    );
}

import { Effect, type Schema } from "effect";
import { type HttpClient, HttpClientResponse } from "effect/http";
import { classifyProviderFailure } from "../../lib/provider-failure";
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
  return (schema, path, urlParams) =>
    client.get(path, urlParams ? { urlParams } : undefined).pipe(
      Effect.flatMap(HttpClientResponse.schemaBodyJson(schema)),
      Effect.timeout("5 seconds"),
      Effect.mapError((cause) => new TmdbError(classifyProviderFailure(cause))),
    );
}

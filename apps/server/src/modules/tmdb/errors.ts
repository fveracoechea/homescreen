import { Schema } from "effect";

export class TmdbError extends Schema.TaggedError<TmdbError, { readonly brand: unique symbol }>()(
  "TmdbError",
  {
    reason: Schema.Literals(["invalid-response", "HttpClientError", "TimeoutError"]),
    status: Schema.optionalKey(Schema.Int),
  },
) {}

export class TmdbFilmNotFound extends Schema.TaggedError<
  TmdbFilmNotFound,
  { readonly brand: unique symbol }
>()("TmdbFilmNotFound", {}) {}

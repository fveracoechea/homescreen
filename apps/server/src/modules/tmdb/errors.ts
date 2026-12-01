import { Schema } from "effect";

export class TmdbError extends Schema.TaggedError<TmdbError, { readonly brand: unique symbol }>()(
  "TmdbError",
  {
    reason: Schema.Literals(["invalid-response", "HttpClientError", "TimeoutError", "not-found"]),
  },
) {}

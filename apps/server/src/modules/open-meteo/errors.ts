import { Schema } from "effect";

export class OpenMeteoError extends Schema.TaggedError<
  OpenMeteoError,
  { readonly brand: unique symbol }
>()("OpenMeteo.OpenMeteoError", {
  reason: Schema.Literals(["http", "timeout", "invalid-response", "location-not-found"]),
}) {}

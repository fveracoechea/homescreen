import { Schema } from "effect";

export class DiscoveryError extends Schema.TaggedError<
  DiscoveryError,
  { readonly brand: unique symbol }
>()("DiscoveryError", {
  reason: Schema.Literals([
    "missing-results",
    "invalid-card",
    "invalid-response",
    "HttpClientError",
    "TimeoutError",
  ]),
}) {}

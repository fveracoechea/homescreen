import { Schema } from "effect";

export class CatalogError extends Schema.TaggedError<
  CatalogError,
  { readonly brand: unique symbol }
>()("CatalogError", {
  reason: Schema.Literals([
    "missing-results",
    "invalid-card",
    "invalid-response",
    "HttpClientError",
    "TimeoutError",
  ]),
}) {}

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

import { Schema } from "effect";
import { providerFailureReasons, providerStatus } from "../../lib/provider-failure";

export class CatalogError extends Schema.TaggedError<
  CatalogError,
  { readonly brand: unique symbol }
>()("MediaCatalog.CatalogError", {
  reason: Schema.Literals(["missing-results", "invalid-card", ...providerFailureReasons]),
  status: providerStatus,
}) {}

export class DiscoveryError extends Schema.TaggedError<
  DiscoveryError,
  { readonly brand: unique symbol }
>()("MediaCatalog.DiscoveryError", {
  reason: Schema.Literals(["missing-results", "invalid-card", ...providerFailureReasons]),
  status: providerStatus,
}) {}

export class FilmError extends Schema.TaggedError<FilmError, { readonly brand: unique symbol }>()(
  "MediaCatalog.FilmError",
  {
    reason: Schema.Literals([
      "not-found",
      "incomplete-details",
      "invalid-details",
      ...providerFailureReasons,
    ]),
    status: providerStatus,
  },
) {}

export class ShowError extends Schema.TaggedError<ShowError, { readonly brand: unique symbol }>()(
  "MediaCatalog.ShowError",
  {
    reason: Schema.Literals([
      "not-found",
      "invalid-show",
      "incomplete-details",
      "invalid-details",
      ...providerFailureReasons,
    ]),
    status: providerStatus,
  },
) {}

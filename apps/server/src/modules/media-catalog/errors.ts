import { type Cause, Match, Schema } from "effect";
import { ProviderFailureReason, ProviderStatus } from "../provider/main";
import type { TmdbError } from "../tmdb/main";

export class CatalogError extends Schema.TaggedError<
  CatalogError,
  { readonly brand: unique symbol }
>()("MediaCatalog.CatalogError", {
  reason: Schema.Literals(["missing-results", "invalid-card", ...ProviderFailureReason.literals]),
  status: ProviderStatus,
}) {}

export class DiscoveryError extends Schema.TaggedError<
  DiscoveryError,
  { readonly brand: unique symbol }
>()("MediaCatalog.DiscoveryError", {
  reason: Schema.Literals(["missing-results", "invalid-card", ...ProviderFailureReason.literals]),
  status: ProviderStatus,
}) {}

export function toDiscoveryError(
  error: DiscoveryError | TmdbError | Schema.SchemaError | Cause.TimeoutError,
): DiscoveryError {
  return Match.valueTags(error, {
    "MediaCatalog.DiscoveryError": (failure) => failure,
    "Tmdb.TmdbError": ({ reason, status }) => new DiscoveryError({ reason, status }),
    TimeoutError: () => new DiscoveryError({ reason: "timeout" }),
    SchemaError: () => new DiscoveryError({ reason: "invalid-card" }),
  });
}

export class FilmError extends Schema.TaggedError<FilmError, { readonly brand: unique symbol }>()(
  "MediaCatalog.FilmError",
  {
    reason: Schema.Literals([
      "not-found",
      "incomplete-details",
      "invalid-details",
      ...ProviderFailureReason.literals,
    ]),
    status: ProviderStatus,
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
      ...ProviderFailureReason.literals,
    ]),
    status: ProviderStatus,
  },
) {}

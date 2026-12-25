import { Schema } from "effect";
import { ProviderFailureReason, ProviderStatus } from "../provider/main";

export class TmdbError extends Schema.TaggedError<TmdbError, { readonly brand: unique symbol }>()(
  "Tmdb.TmdbError",
  {
    reason: ProviderFailureReason,
    status: ProviderStatus,
  },
) {}

export class TmdbFilmNotFound extends Schema.TaggedError<
  TmdbFilmNotFound,
  { readonly brand: unique symbol }
>()("Tmdb.TmdbFilmNotFound", {}) {}

export class TmdbShowNotFound extends Schema.TaggedError<
  TmdbShowNotFound,
  { readonly brand: unique symbol }
>()("Tmdb.TmdbShowNotFound", {}) {}

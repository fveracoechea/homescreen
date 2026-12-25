import { Schema } from "effect";
import { providerFailureReasons, providerStatus } from "../../lib/provider-failure";

export class TmdbError extends Schema.TaggedError<TmdbError, { readonly brand: unique symbol }>()(
  "Tmdb.TmdbError",
  {
    reason: Schema.Literals(providerFailureReasons),
    status: providerStatus,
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

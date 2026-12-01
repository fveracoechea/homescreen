import { Schema } from "effect";

export const FilmId = Schema.String.check(Schema.isPattern(/^[1-9]\d{0,8}$/));

const Region = Schema.Literals(["US", "GB", "CA"]);

export const FilmInput = Schema.Struct({
  id: FilmId,
  region: Schema.optionalKey(Region),
});

const PositiveId = Schema.Int.check(Schema.isGreaterThan(0));
const Image = Schema.NullOr(
  Schema.String.check(
    Schema.isPattern(
      /^https:\/\/image\.tmdb\.org\/t\/p\/(?:w780|w500|w185)\/[A-Za-z0-9]+\.(?:jpg|png|webp)$/,
    ),
  ),
);
const Trailer = Schema.Struct({
  key: Schema.String.check(Schema.isPattern(/^[A-Za-z0-9_-]{11}$/)),
  name: Schema.String.check(Schema.isMaxLength(500)),
});
const Providers = Schema.Array(
  Schema.Struct({
    id: PositiveId,
    name: Schema.String.check(Schema.isMaxLength(200)),
    logo: Image,
  }),
).check(Schema.isMaxLength(100));
const Availability = Schema.Struct({
  link: Schema.String.check(Schema.isPattern(/^https:\/\/www\.themoviedb\.org\//)),
  flatrate: Providers,
  rent: Providers,
  buy: Providers,
  free: Providers,
  ads: Providers,
});
const Names = Schema.Array(Schema.String).check(Schema.isMaxLength(100));
const NonNegativeInteger = Schema.Int.check(Schema.isGreaterThanOrEqualTo(0));

export const FilmOutput = Schema.Struct({
  source: Schema.Literal("live"),
  region: Region,
  availability: Schema.NullOr(Availability),
  film: Schema.Struct({
    id: PositiveId,
    title: Schema.String.check(Schema.isMinLength(1), Schema.isMaxLength(500)),
    overview: Schema.String.check(Schema.isMaxLength(20000)),
    year: Schema.String.check(Schema.isMaxLength(4)),
    artwork: Image,
    poster: Image,
    originalTitle: Schema.optionalKey(Schema.String.check(Schema.isMaxLength(500))),
    productionCompanies: Schema.optionalKey(Names),
    productionCountries: Schema.optionalKey(Names),
    status: Schema.String.check(Schema.isMaxLength(200)),
    tagline: Schema.String.check(Schema.isMaxLength(2000)),
    originalLanguage: Schema.NullOr(Schema.String.check(Schema.isPattern(/^[a-z]{2,3}$/))),
    rating: Schema.NullOr(Schema.Finite.check(Schema.isBetween({ minimum: 0, maximum: 10 }))),
    certification: Schema.NullOr(
      Schema.String.check(Schema.isTrimmed(), Schema.isMinLength(1), Schema.isMaxLength(100)),
    ),
    votes: Schema.NullOr(NonNegativeInteger),
    genres: Names,
    languages: Names,
    cast: Schema.Array(
      Schema.Struct({
        id: PositiveId,
        name: Schema.String,
        character: Schema.String,
        portrait: Image,
      }),
    ).check(Schema.isMaxLength(20)),
    trailers: Schema.Array(Trailer).check(Schema.isMaxLength(10)),
    runtime: NonNegativeInteger,
    releaseDate: Schema.String.check(Schema.isMaxLength(10)),
    budget: Schema.NullOr(PositiveId),
    revenue: Schema.optionalKey(Schema.NullOr(PositiveId)),
    directors: Names,
  }),
});

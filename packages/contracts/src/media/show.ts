import { Schema } from "effect";
import { Image, Trailer } from "./schemas";

const Region = Schema.Literals(["US", "GB", "CA"]);
const PositiveInt = Schema.Int.check(Schema.isGreaterThan(0));
const NonNegativeInt = Schema.Int.check(Schema.isGreaterThanOrEqualTo(0));
const Title = Schema.String.check(Schema.isMaxLength(500));
const Overview = Schema.String.check(Schema.isMaxLength(20000));
const DateText = Schema.String.check(Schema.isMaxLength(10));
const Names = Schema.Array(Schema.String).check(Schema.isMaxLength(100));

const Providers = Schema.Array(
  Schema.Struct({
    id: PositiveInt,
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

export const ShowInput = Schema.Struct({
  id: PositiveInt.check(Schema.isLessThanOrEqualTo(999999999)),
  region: Schema.optionalKey(Region),
});

export const ShowOutput = Schema.Struct({
  source: Schema.Literal("live"),
  region: Region,
  availability: Schema.NullOr(Availability),
  show: Schema.Struct({
    id: PositiveInt,
    title: Title.check(Schema.isMinLength(1)),
    overview: Overview,
    year: Schema.String.check(Schema.isMaxLength(4)),
    firstAirDate: DateText,
    artwork: Image,
    poster: Image,
    status: Schema.String.check(Schema.isMaxLength(200)),
    tagline: Schema.String.check(Schema.isMaxLength(2000)),
    rating: Schema.NullOr(
      Schema.Finite.check(Schema.isGreaterThanOrEqualTo(0), Schema.isLessThanOrEqualTo(10)),
    ),
    votes: Schema.NullOr(NonNegativeInt),
    seasons: Schema.NullOr(NonNegativeInt),
    episodes: Schema.NullOr(NonNegativeInt),
    originalLanguage: Schema.NullOr(Schema.String.check(Schema.isPattern(/^[a-z]{2,3}$/))),
    originalTitle: Schema.optionalKey(Title),
    productionCompanies: Schema.optionalKey(Names),
    productionCountries: Schema.optionalKey(Names),
    networks: Schema.optionalKey(Names),
    certification: Schema.NullOr(
      Schema.String.check(Schema.isMinLength(1), Schema.isMaxLength(100)),
    ),
    runtimes: Schema.Array(PositiveInt).check(Schema.isMaxLength(100)),
    creators: Names,
    genres: Names,
    languages: Names,
    cast: Schema.Array(
      Schema.Struct({
        id: PositiveInt,
        name: Schema.String,
        character: Schema.String,
        portrait: Image,
      }),
    ).check(Schema.isMaxLength(20)),
    trailers: Schema.Array(Trailer).check(Schema.isMaxLength(10)),
    seasonSummaries: Schema.Array(
      Schema.Struct({
        id: PositiveInt,
        number: NonNegativeInt,
        title: Title,
        airDate: Schema.NullOr(DateText),
        episodes: Schema.NullOr(NonNegativeInt),
        overview: Overview,
        poster: Image,
      }),
    ),
  }),
});

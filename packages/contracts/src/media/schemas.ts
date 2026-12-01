import { Schema } from "effect";

export const Image = Schema.NullOr(
  Schema.String.check(
    Schema.isPattern(
      /^https:\/\/image\.tmdb\.org\/t\/p\/(?:w780|w500|w185)\/[A-Za-z0-9]+\.(?:jpg|png|webp)$/,
    ),
  ),
);

export const Trailer = Schema.Struct({
  key: Schema.String.check(Schema.isPattern(/^[A-Za-z0-9_-]{11}$/)),
  name: Schema.String.check(Schema.isMaxLength(500)),
});

export const TrendingTodayInput = Schema.Struct({
  region: Schema.optionalKey(Schema.Literals(["US", "GB", "CA"])),
});

export const DiscoveryItem = Schema.Struct({
  id: Schema.Int.check(Schema.isGreaterThan(0)),
  title: Schema.String.check(Schema.isMinLength(1), Schema.isMaxLength(500)),
  overview: Schema.String.check(Schema.isMaxLength(20000)),
  year: Schema.String.check(Schema.isMaxLength(4)),
  artwork: Image,
  poster: Image,
  kind: Schema.Literals(["movie", "tv"]),
  trailer: Schema.NullOr(Trailer),
});

export const DiscoveryOutput = Schema.Struct({
  source: Schema.Literal("live"),
  items: Schema.Array(DiscoveryItem).check(Schema.isMaxLength(20)),
});

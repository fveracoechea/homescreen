import { Schema } from "effect";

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

export const TrendingTodayInput = Schema.Struct({
  region: Schema.optionalKey(Schema.Literals(["US", "GB", "CA"])),
});

const CatalogItem = Schema.Struct({
  id: Schema.Int.check(Schema.isGreaterThan(0)),
  title: Schema.String.check(Schema.isMinLength(1), Schema.isMaxLength(500)),
  overview: Schema.String.check(Schema.isMaxLength(20000)),
  year: Schema.String.check(Schema.isMaxLength(4)),
  artwork: Image,
  poster: Image,
});

export const CatalogInput = Schema.Struct({
  category: Schema.optionalKey(Schema.Literals(["trending", "popular"])),
});

export const CatalogOutput = Schema.Struct({
  source: Schema.Literal("live"),
  items: Schema.Array(CatalogItem).check(Schema.isMaxLength(20)),
});

export const DiscoveryItem = Schema.Struct({
  ...CatalogItem.fields,
  kind: Schema.Literals(["movie", "tv"]),
  trailer: Schema.NullOr(Trailer),
});

export const DiscoveryOutput = Schema.Struct({
  source: Schema.Literal("live"),
  items: Schema.Array(DiscoveryItem).check(Schema.isMaxLength(20)),
});

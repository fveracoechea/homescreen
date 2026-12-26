import { Schema } from "effect";

export const MediaIdText = Schema.String.check(Schema.isPattern(/^[1-9]\d{0,8}$/));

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

const Region = Schema.optionalKey(Schema.Literals(["US", "GB", "CA"]));
export const TrendingTodayInput = Schema.Struct({ region: Region });

const PopularCategory = Schema.Literals(["streaming", "tv", "rent", "theaters"]);
export const DiscoveryInput = Schema.Union([
  Schema.Struct({
    section: Schema.Literal("trending"),
    category: Schema.Literal("week"),
    region: Region,
  }),
  Schema.Struct({
    section: Schema.Literal("trailers"),
    category: Schema.Union([Schema.Literal("popular"), PopularCategory]),
    region: Region,
  }),
  Schema.Struct({
    section: Schema.Literal("popular"),
    category: PopularCategory,
    region: Region,
  }),
]);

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
  rating: Schema.optionalKey(Schema.Finite.check(Schema.isBetween({ minimum: 0, maximum: 10 }))),
  kind: Schema.Literals(["movie", "tv"]),
  trailer: Schema.NullOr(Trailer),
});

export const DiscoveryOutput = Schema.Struct({
  source: Schema.Literal("live"),
  items: Schema.Array(DiscoveryItem).check(Schema.isMaxLength(20)),
});

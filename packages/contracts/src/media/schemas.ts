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

const sharedGenres = {
  Animation: 16,
  Comedy: 35,
  Crime: 80,
  Documentary: 99,
  Drama: 18,
  Family: 10751,
  Mystery: 9648,
  Western: 37,
};
export const genres = {
  movie: {
    Action: 28,
    Adventure: 12,
    ...sharedGenres,
    Fantasy: 14,
    History: 36,
    Horror: 27,
    Music: 10402,
    Romance: 10749,
    "Science Fiction": 878,
    "TV Movie": 10770,
    Thriller: 53,
    War: 10752,
  },
  tv: {
    "Action & Adventure": 10759,
    ...sharedGenres,
    Kids: 10762,
    News: 10763,
    Reality: 10764,
    "Sci-Fi & Fantasy": 10765,
    Soap: 10766,
    Talk: 10767,
    "War & Politics": 10768,
  },
};

export const explorePages = [1, 2, 3] as const;

export const explorePageSize = 24;

export const ExploreInput = Schema.Struct({
  kind: DiscoveryItem.fields.kind,
  query: Schema.String.check(Schema.isMaxLength(160)),
  genre: Schema.Int,
  sort: Schema.Literals(["popularity", "rating", "newest"]),
  page: Schema.Literals(explorePages),
}).check(
  Schema.makeFilter(
    ({ genre, kind }) => genre === 0 || Object.values(genres[kind]).includes(genre),
  ),
);

export const ExploreOutput = Schema.Struct({
  source: Schema.Literal("live"),
  total: Schema.Int.check(Schema.isGreaterThanOrEqualTo(0)),
  items: Schema.Array(DiscoveryItem).check(Schema.isMaxLength(explorePageSize)),
  remaining: Schema.optional(
    Schema.Array(DiscoveryItem).check(
      Schema.isMaxLength(explorePageSize * (explorePages.length - 1)),
    ),
  ),
});

export const DiscoveryOutput = Schema.Struct({
  source: Schema.Literal("live"),
  items: Schema.Array(DiscoveryItem).check(Schema.isMaxLength(20)),
});

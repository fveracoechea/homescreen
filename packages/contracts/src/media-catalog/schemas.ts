import { z } from "zod";

export const DevelopmentConfig = z.strictObject({ live: z.boolean() });

export const CatalogQuery = z.strictObject({
  category: z.enum(["trending", "popular"]).default("trending"),
});

export const FilmParams = z.strictObject({ id: z.string().regex(/^[1-9]\d{0,8}$/) });

const zRegion = z.enum(["US", "GB", "CA"]);
export const FilmQuery = z.strictObject({
  region: zRegion.default("US"),
});

const zImage = z
  .string()
  .regex(/^https:\/\/image\.tmdb\.org\/t\/p\/(?:w780|w500|w185)\/[A-Za-z0-9]+\.(?:jpg|png|webp)$/)
  .nullable();
const Trailer = z.strictObject({
  key: z.string().regex(/^[A-Za-z0-9_-]{11}$/),
  name: z.string().max(500),
});
const Provider = z.strictObject({
  id: z.int().positive(),
  name: z.string().max(200),
  logo: zImage,
});
export const LiveAvailability = z.strictObject({
  link: z.url().regex(/^https:\/\/www\.themoviedb\.org\//),
  flatrate: z.array(Provider).max(100),
  rent: z.array(Provider).max(100),
  buy: z.array(Provider).max(100),
  free: z.array(Provider).max(100),
  ads: z.array(Provider).max(100),
});

export const CatalogItem = z.strictObject({
  id: z.int().positive(),
  title: z.string().min(1).max(500),
  overview: z.string().max(20000),
  year: z.string().max(4),
  artwork: zImage,
  poster: zImage,
});

export const CatalogOutput = z.strictObject({
  source: z.literal("live"),
  items: z.array(CatalogItem).max(20),
});

export const DiscoveryQuery = z.discriminatedUnion("section", [
  z.strictObject({
    section: z.literal("trending"),
    category: z.enum(["today", "week"]),
    region: zRegion.default("US"),
  }),
  z.strictObject({
    section: z.literal("trailers"),
    category: z.enum(["popular", "streaming", "tv", "rent", "theaters"]),
    region: zRegion.default("US"),
  }),
  z.strictObject({
    section: z.literal("popular"),
    category: z.enum(["streaming", "tv", "rent", "theaters"]),
    region: zRegion.default("US"),
  }),
]);

export const DiscoveryItem = CatalogItem.extend({
  kind: z.enum(["movie", "tv"]),
  trailer: Trailer.nullable(),
});

export const DiscoveryOutput = z.strictObject({
  source: z.literal("live"),
  items: z.array(DiscoveryItem).max(20),
});

export const FilmOutput = z.strictObject({
  source: z.literal("live"),
  film: CatalogItem.extend({
    runtime: z.int().nonnegative(),
    status: z.string().max(200),
    tagline: z.string().max(2000),
    releaseDate: z.string().max(10),
    budget: z.int().positive().nullable(),
    originalLanguage: z
      .string()
      .regex(/^[a-z]{2,3}$/)
      .nullable(),
    rating: z.number().min(0).max(10).nullable(),
    votes: z.int().nonnegative().nullable(),
    genres: z.array(z.string()).max(100),
    directors: z.array(z.string()).max(100),
    languages: z.array(z.string()).max(100),
    cast: z
      .array(
        z.strictObject({
          id: z.int().positive(),
          name: z.string(),
          character: z.string(),
          portrait: zImage,
        }),
      )
      .max(20),
    trailers: z.array(Trailer).max(10),
  }),
  region: zRegion,
  availability: LiveAvailability.nullable(),
});

export const ShowParams = z.strictObject({ id: z.string().regex(/^[1-9]\d{0,8}$/) });

export const ShowQuery = z.strictObject({ region: zRegion.default("US") });

export const ShowOutput = z.strictObject({
  source: z.literal("live"),
  region: zRegion,
  availability: LiveAvailability.nullable(),
  show: FilmOutput.shape.film
    .omit({ runtime: true, releaseDate: true, budget: true, directors: true })
    .extend({
      firstAirDate: z.string().max(10),
      creators: z.array(z.string()).max(100),
      runtimes: z.array(z.int().positive()).max(100),
      seasons: z.int().nonnegative().nullable(),
      episodes: z.int().nonnegative().nullable(),
      seasonSummaries: z.array(
        z.strictObject({
          id: z.int().positive(),
          number: z.int().nonnegative(),
          title: z.string().max(500),
          airDate: z.string().max(10).nullable(),
          episodes: z.int().nonnegative().nullable(),
          overview: z.string().max(20000),
          poster: zImage,
        }),
      ),
    }),
});

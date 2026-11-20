import { z } from "zod";

export const developmentConfig = z.strictObject({ live: z.boolean() });

export const catalogQuery = z.strictObject({
  category: z.enum(["trending", "popular"]).default("trending"),
});
export const filmParams = z.strictObject({ id: z.string().regex(/^[1-9]\d{0,8}$/) });
const region = z.enum(["US", "GB", "CA"]);
export const filmQuery = z.strictObject({
  region: region.default("US"),
});
const image = z
  .string()
  .regex(/^https:\/\/image\.tmdb\.org\/t\/p\/(?:w780|w500|w185)\/[A-Za-z0-9]+\.(?:jpg|png|webp)$/)
  .nullable();
const trailer = z.strictObject({
  key: z.string().regex(/^[A-Za-z0-9_-]{11}$/),
  name: z.string().max(500),
});
const provider = z.strictObject({ id: z.int().positive(), name: z.string().max(200), logo: image });
export const liveAvailability = z.strictObject({
  link: z.url().regex(/^https:\/\/www\.themoviedb\.org\//),
  flatrate: z.array(provider).max(100),
  rent: z.array(provider).max(100),
  buy: z.array(provider).max(100),
  free: z.array(provider).max(100),
  ads: z.array(provider).max(100),
});
export const catalogItem = z.strictObject({
  id: z.int().positive(),
  title: z.string().min(1).max(500),
  overview: z.string().max(20000),
  year: z.string().max(4),
  artwork: image,
  poster: image,
});
export const catalogOutput = z.strictObject({
  source: z.literal("live"),
  items: z.array(catalogItem).max(20),
});
export const discoveryQuery = z.discriminatedUnion("section", [
  z.strictObject({
    section: z.literal("trending"),
    category: z.enum(["today", "week"]),
    region: region.default("US"),
  }),
  z.strictObject({
    section: z.literal("trailers"),
    category: z.enum(["popular", "streaming", "tv", "rent", "theaters"]),
    region: region.default("US"),
  }),
  z.strictObject({
    section: z.literal("popular"),
    category: z.enum(["streaming", "tv", "rent", "theaters"]),
    region: region.default("US"),
  }),
]);
export const discoveryItem = catalogItem.extend({
  kind: z.enum(["movie", "tv"]),
  trailer: trailer.nullable(),
});
export const discoveryOutput = z.strictObject({
  source: z.literal("live"),
  items: z.array(discoveryItem).max(20),
});
export const filmOutput = z.strictObject({
  source: z.literal("live"),
  film: catalogItem.extend({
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
          portrait: image,
        }),
      )
      .max(20),
    trailers: z.array(trailer).max(10),
  }),
  region,
  availability: liveAvailability.nullable(),
});

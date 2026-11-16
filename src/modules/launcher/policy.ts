import { z } from "zod";

export const configuredFavorite = z.strictObject({
  name: z
    .string()
    .trim()
    .min(1)
    .max(80)
    .regex(/^[^\p{Cc}]+$/u),
  appId: z
    .string()
    .trim()
    .min(1)
    .max(256)
    .regex(/^[^\s\p{Cc}]+$/u),
});

export type Favorite = z.infer<typeof configuredFavorite>;

export const persistedFavorites = z.strictObject({
  version: z.literal(1),
  favorites: z
    .array(configuredFavorite)
    .max(32)
    .refine(
      (favorites) => new Set(favorites.map((favorite) => favorite.appId)).size === favorites.length,
    ),
});

import { Schema } from "effect";

export interface Favorite {
  name: string;
  appId: string;
}

const FavoriteName = Schema.Trim.check(
  Schema.isNonEmpty(),
  Schema.isMaxLength(80),
  Schema.isPattern(/^[^\p{Cc}]+$/u),
);
const FavoriteAppId = Schema.Trim.check(
  Schema.isNonEmpty(),
  Schema.isMaxLength(256),
  Schema.isPattern(/^[^\s\p{Cc}]+$/u),
);

export const FavoriteSchema = Schema.Struct({ name: FavoriteName, appId: FavoriteAppId });

const isFavoriteName = Schema.is(FavoriteName);
const isFavoriteAppId = Schema.is(FavoriteAppId);

export function favoriteFieldErrors(input: Favorite) {
  const name = input.name.trim();
  const appId = input.appId.trim();
  return {
    name: isFavoriteName(name) ? undefined : "Display name must be 1-80 characters.",
    appId: isFavoriteAppId(appId)
      ? undefined
      : "App ID must be 1-256 characters without whitespace or controls.",
  };
}

export const parseFavorite: (input: unknown) => Favorite = Schema.decodeUnknownSync(
  FavoriteSchema,
  {
    onExcessProperty: "error",
  },
);

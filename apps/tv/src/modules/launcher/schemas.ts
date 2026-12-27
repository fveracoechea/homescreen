import { Schema } from "effect";

export interface Favorite {
  name: string;
  appId: string;
}

export const pinLimit = 32;

export const customAppLimit = 128;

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

export const HdmiFavoriteSchema = Schema.Struct({ name: FavoriteName, inputId: FavoriteAppId });

export const ShortcutSchema = Schema.Union([FavoriteSchema, HdmiFavoriteSchema]);

export type HdmiFavorite = typeof HdmiFavoriteSchema.Type;

export type Shortcut = typeof ShortcutSchema.Type;

export function shortcutId(shortcut: Shortcut) {
  return "appId" in shortcut ? shortcut.appId : `HDMI ${shortcut.inputId}`;
}

export const AppVisibilitySchema = Schema.Struct({
  appId: FavoriteAppId,
  hidden: Schema.Boolean,
});

export type AppVisibility = typeof AppVisibilitySchema.Type;

export const favoriteFormSchema = Schema.toStandardSchemaV1(FavoriteSchema, {
  parseOptions: { errors: "all" },
});

export const isFavoriteAppId = Schema.is(FavoriteAppId);

export const parseFavorite: (input: unknown) => Favorite = Schema.decodeUnknownSync(
  FavoriteSchema,
  {
    onExcessProperty: "error",
  },
);

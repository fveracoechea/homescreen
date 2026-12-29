import { Schema } from "effect";
import { HdmiInputId, LaunchAppId } from "../tv-host/main";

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
const SavedId = Schema.Trim.check(
  Schema.isNonEmpty(),
  Schema.isMaxLength(256),
  Schema.isPattern(/^[^\s\p{Cc}]+$/u),
);

export const FavoriteSchema = Schema.Struct({
  name: FavoriteName,
  appId: SavedId.pipe(Schema.decodeTo(LaunchAppId)),
});

export const HdmiFavoriteSchema = Schema.Struct({
  name: FavoriteName,
  inputId: SavedId.pipe(Schema.decodeTo(HdmiInputId)),
});

export const ShortcutSchema = Schema.Union([FavoriteSchema, HdmiFavoriteSchema]);

export type Shortcut = typeof ShortcutSchema.Type;

export type HdmiFavorite = typeof HdmiFavoriteSchema.Type;

export type ShortcutInput = typeof ShortcutSchema.Encoded;

export type HdmiFavoriteInput = typeof HdmiFavoriteSchema.Encoded;

export type SavedApp = typeof FavoriteSchema.Type;

export function shortcutId(shortcut: ShortcutInput) {
  return "appId" in shortcut ? shortcut.appId : `HDMI ${shortcut.inputId}`;
}

export const AppVisibilitySchema = Schema.Struct({
  appId: SavedId,
  hidden: Schema.Boolean,
});

export type AppVisibility = typeof AppVisibilitySchema.Type;

export const parseFavorite = Schema.decodeUnknownSync(FavoriteSchema, {
  onExcessProperty: "error",
});

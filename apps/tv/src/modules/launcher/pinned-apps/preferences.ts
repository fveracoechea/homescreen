import { Schema, SchemaGetter } from "effect";
import { catalogByTarget } from "./catalog";
import {
  AppVisibilitySchema,
  FavoriteSchema,
  ShortcutSchema,
  customAppLimit,
  pinLimit,
  shortcutId,
} from "../schemas";

const key = "homescreen.launcher.favorites";
const maxLength = 65536;
const promotedAppIds = new Set(["org.webosbrew.hbchannel", "com.webos.app.discovery"]);

const uniqueAppIds = Schema.makeFilter(
  (apps: readonly { appId: string }[]) =>
    new Set(apps.map((app) => app.appId)).size === apps.length,
);
const LegacyFavorites = Schema.Array(FavoriteSchema).check(
  Schema.isMaxLength(pinLimit),
  uniqueAppIds,
);
const CustomApps = Schema.Array(FavoriteSchema).check(
  Schema.isMaxLength(customAppLimit),
  uniqueAppIds,
);
const Visibility = Schema.Array(AppVisibilitySchema).check(uniqueAppIds);
const StoredFields = {
  favorites: Schema.Array(ShortcutSchema).check(
    Schema.isMaxLength(pinLimit),
    Schema.makeFilter((favorites) => new Set(favorites.map(shortcutId)).size === favorites.length),
  ),
  customApps: CustomApps,
  visibility: Schema.optionalKey(Visibility),
  initialCatalog: Schema.optionalKey(Schema.Literal(true)),
};
const Current = Schema.Struct({
  ...StoredFields,
  customApps: CustomApps.check(
    Schema.makeFilter((apps) => apps.every((app) => !catalogByTarget.has(app.appId))),
  ),
});
const Version1 = Schema.Struct({ version: Schema.Literal(1), favorites: LegacyFavorites });
const Version2 = Schema.Struct({
  version: Schema.Literal(2),
  favorites: LegacyFavorites,
  customApps: CustomApps,
});
const Version3 = Schema.Struct({
  ...StoredFields,
  version: Schema.Literal(3),
  favorites: LegacyFavorites,
});
const Version4 = Schema.Struct({ version: Schema.Literal(4), ...StoredFields });
const StoredPreferences = Schema.fromJsonString(
  Schema.Union([Version1, Version2, Version3, Version4]).pipe(
    Schema.decodeTo(Schema.toType(Current), {
      decode: SchemaGetter.transform((value) => ({
        favorites: value.favorites,
        customApps:
          value.version === 1
            ? []
            : value.customApps.filter((app) => !promotedAppIds.has(app.appId)),
        ...("visibility" in value && value.visibility ? { visibility: value.visibility } : {}),
        ...("initialCatalog" in value && value.initialCatalog
          ? { initialCatalog: value.initialCatalog }
          : {}),
      })),
      encode: SchemaGetter.transform((preferences) => {
        const { favorites: shortcuts, customApps, visibility, initialCatalog } = preferences;
        const favorites = shortcuts.filter((item) => "appId" in item);
        if (favorites.length !== shortcuts.length) return { version: 4, ...preferences };
        if (visibility?.length || initialCatalog) return { version: 3, ...preferences, favorites };
        return customApps.length
          ? { version: 2, favorites, customApps }
          : { version: 1, favorites };
      }),
    }),
  ),
);
const decode = Schema.decodeUnknownSync(StoredPreferences, { onExcessProperty: "error" });
const encode = Schema.encodeSync(StoredPreferences, { onExcessProperty: "error" });

export const Preferences = {
  key,
  read(storage: Storage) {
    const raw = storage.getItem(key);
    if (raw === null) return null;
    if (raw.length > maxLength) throw new Error("Pinned apps storage exceeds its limit");
    return decode(raw);
  },
  write(storage: Storage, preferences: typeof Current.Type) {
    const raw = encode(preferences);
    if (raw.length > maxLength) throw new Error("Preferences exceed their limit");
    storage.setItem(key, raw);
  },
};

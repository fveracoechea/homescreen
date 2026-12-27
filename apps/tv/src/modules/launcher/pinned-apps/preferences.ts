import { Schema, SchemaGetter } from "effect";
import { catalogByTarget } from "./catalog";
import { FavoriteSchema, customAppLimit, pinLimit, type Favorite } from "../schemas";

const key = "homescreen.launcher.favorites";
const maxLength = 65536;
const promotedAppIds = new Set(["org.webosbrew.hbchannel", "com.webos.app.discovery"]);

const uniqueAppIds = Schema.makeFilter(
  (apps: readonly Favorite[]) => new Set(apps.map((app) => app.appId)).size === apps.length,
);
const Favorites = Schema.Array(FavoriteSchema).check(Schema.isMaxLength(pinLimit), uniqueAppIds);
const CustomApps = Schema.Array(FavoriteSchema).check(
  Schema.isMaxLength(customAppLimit),
  uniqueAppIds,
);
const Current = Schema.Struct({
  favorites: Favorites,
  customApps: CustomApps.check(
    Schema.makeFilter((apps) => apps.every((app) => !catalogByTarget.has(app.appId))),
  ),
});
const Version1 = Schema.Struct({ version: Schema.Literal(1), favorites: Favorites });
const Version2 = Schema.Struct({
  version: Schema.Literal(2),
  favorites: Favorites,
  customApps: CustomApps,
});
const StoredPreferences = Schema.fromJsonString(
  Schema.Union([Version1, Version2]).pipe(
    Schema.decodeTo(Current, {
      decode: SchemaGetter.transform((value) => ({
        favorites: value.favorites,
        customApps:
          value.version === 2
            ? value.customApps.filter((app) => !promotedAppIds.has(app.appId))
            : [],
      })),
      encode: SchemaGetter.transform(({ favorites, customApps }) =>
        customApps.length ? { version: 2, favorites, customApps } : { version: 1, favorites },
      ),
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

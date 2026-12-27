import { createStore as createPreferenceStore } from "@tanstack/react-store";
import { Result, Schema } from "effect";
import {
  AppVisibilitySchema,
  FavoriteSchema,
  pinLimit,
  type AppVisibility,
  type Favorite,
} from "../schemas";
import { catalogApps, catalogByTarget } from "./catalog";
import { EditFailure } from "../errors";
import { Preferences } from "./preferences";

const decodeFavorite = Schema.decodeUnknownResult(FavoriteSchema, { onExcessProperty: "error" });
const decodeVisibility = Schema.decodeUnknownResult(AppVisibilitySchema, {
  onExcessProperty: "error",
});

interface Snapshot {
  favorites: readonly Favorite[];
  customApps: readonly Favorite[];
  visibility: readonly AppVisibility[];
  warning: "ReadFailed" | "WriteFailed" | null;
  preview: boolean;
}

interface FavoriteMove {
  favorite: Favorite;
  position: number;
  total: number;
}

function createStore(browser: Window, demo: boolean) {
  function read(): Snapshot {
    try {
      const parsed = Preferences.read(browser.localStorage);
      if (parsed === null)
        return {
          favorites: demo ? catalogApps.map(({ name, appId }) => ({ name, appId })) : [],
          customApps: [],
          visibility: [],
          warning: null,
          preview: true,
        };
      return {
        favorites: parsed.favorites,
        customApps: parsed.customApps,
        visibility: parsed.visibility ?? [],
        warning: null,
        preview: parsed.initialCatalog === true,
      };
    } catch {
      return {
        favorites: [],
        customApps: [],
        visibility: [],
        preview: false,
        warning: "ReadFailed",
      };
    }
  }

  const preferences = createPreferenceStore(read());
  let unsaved = false;
  const listeners = new Set<() => void>();

  function reconcile() {
    if (unsaved) return;
    const snapshot = preferences.get();
    const next = read();
    next.warning = snapshot.warning ?? next.warning;
    if (JSON.stringify(next) === JSON.stringify(snapshot)) return;
    preferences.setState(() => next);
  }

  function storageChanged(event: StorageEvent) {
    if (event.key !== null && event.key !== Preferences.key) return;
    try {
      if (event.storageArea !== browser.localStorage) return;
    } catch {
      return;
    }
    reconcile();
  }

  function persist(next: Snapshot) {
    const { favorites, customApps, visibility, preview } = next;
    let warning: Snapshot["warning"] = null;
    try {
      Preferences.write(browser.localStorage, {
        favorites,
        customApps,
        ...(visibility.length ? { visibility } : {}),
        ...(preview ? { initialCatalog: true } : {}),
      });
    } catch {
      warning = "WriteFailed";
    }
    unsaved = warning !== null;
    preferences.setState(() => ({ ...next, warning }));
  }

  function save(favorites: readonly Favorite[]) {
    persist({ ...preferences.get(), favorites, preview: false });
  }

  return {
    getSnapshot: () => preferences.get(),
    subscribe(this: void, listener: () => void) {
      listeners.add(listener);
      const subscription = preferences.subscribe(listener);
      if (listeners.size === 1) {
        browser.addEventListener("storage", storageChanged);
        reconcile();
      }
      return () => {
        subscription.unsubscribe();
        listeners.delete(listener);
        if (listeners.size === 0) browser.removeEventListener("storage", storageChanged);
      };
    },
    setVisibility(input: AppVisibility): Result.Result<void, EditFailure<"InvalidFavorite">> {
      const decoded = decodeVisibility(input);
      if (Result.isFailure(decoded)) return Result.fail(EditFailure.InvalidFavorite());
      const entry = decoded.success;
      const snapshot = preferences.get();
      const visibility = snapshot.visibility.filter((app) => app.appId !== entry.appId);
      persist({ ...snapshot, visibility: [...visibility, entry] });
      return Result.void;
    },
    add(
      input: Favorite,
    ): Result.Result<
      void,
      EditFailure<
        "InvalidFavorite" | "AlreadyPinned" | "SupportedAppAlreadyPinned" | "PinLimitReached"
      >
    > {
      const snapshot = preferences.get();
      const decoded = decodeFavorite(input);
      if (Result.isFailure(decoded)) return Result.fail(EditFailure.InvalidFavorite());
      const favorite = decoded.success;
      if (snapshot.favorites.some((entry) => entry.appId === favorite.appId))
        return Result.fail(EditFailure.AlreadyPinned());
      const catalog = demo ? catalogByTarget.get(favorite.appId) : undefined;
      if (
        catalog &&
        snapshot.favorites.some((entry) => catalogByTarget.get(entry.appId) === catalog)
      )
        return Result.fail(EditFailure.SupportedAppAlreadyPinned());
      if (snapshot.favorites.length >= pinLimit)
        return Result.fail(EditFailure.PinLimitReached({ limit: pinLimit }));
      save([...snapshot.favorites, favorite]);
      return Result.void;
    },
    remove(appId: string): Result.Result<void, EditFailure<"NotPinned">> {
      const snapshot = preferences.get();
      if (!snapshot.favorites.some((favorite) => favorite.appId === appId))
        return Result.fail(EditFailure.NotPinned());
      save(snapshot.favorites.filter((favorite) => favorite.appId !== appId));
      return Result.void;
    },
    move(
      appId: string,
      direction: -1 | 1,
    ): Result.Result<FavoriteMove, EditFailure<"NotPinned" | "CannotMove">> {
      const { favorites } = preferences.get();
      const index = favorites.findIndex((favorite) => favorite.appId === appId);
      const favorite = favorites[index];
      if (!favorite) return Result.fail(EditFailure.NotPinned());
      const nextIndex = index + direction;
      const adjacent = favorites[nextIndex];
      if (!adjacent) return Result.fail(EditFailure.CannotMove());
      const reordered = [...favorites];
      reordered[index] = adjacent;
      reordered[nextIndex] = favorite;
      save(reordered);
      return Result.succeed({ favorite, position: nextIndex + 1, total: favorites.length });
    },
  };
}

const demoStores = new WeakMap<Window, ReturnType<typeof createStore>>();
const nativeStores = new WeakMap<Window, ReturnType<typeof createStore>>();

export function favoritesFor(browser: Window, demo = true) {
  const stores = demo ? demoStores : nativeStores;
  let store = stores.get(browser);
  if (!store) {
    store = createStore(browser, demo);
    stores.set(browser, store);
  }
  return store;
}

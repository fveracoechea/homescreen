import { createStore as createPreferenceStore } from "@tanstack/react-store";
import { Result, Schema } from "effect";
import {
  AppVisibilitySchema,
  FavoriteSchema,
  ShortcutSchema,
  customAppLimit,
  pinLimit,
  shortcutId,
  type AppVisibility,
  type Favorite,
  type HdmiFavorite,
  type Shortcut,
} from "../schemas";
import { catalogApps, catalogByTarget } from "./catalog";
import { EditFailure } from "../errors";
import { Preferences } from "./preferences";

const decodeFavorite = Schema.decodeUnknownResult(FavoriteSchema, { onExcessProperty: "error" });
const decodeShortcut = Schema.decodeUnknownResult(ShortcutSchema, { onExcessProperty: "error" });
const decodeVisibility = Schema.decodeUnknownResult(AppVisibilitySchema, {
  onExcessProperty: "error",
});

interface Snapshot {
  favorites: readonly Shortcut[];
  customApps: readonly Favorite[];
  visibility: readonly AppVisibility[];
  warning: "ReadFailed" | "WriteFailed" | null;
  preview: boolean;
}

interface FavoriteMove {
  favorite: Shortcut;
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

  function save(favorites: readonly Shortcut[], customApps = preferences.get().customApps) {
    persist({ ...preferences.get(), favorites, customApps, preview: false });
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
      input: Shortcut,
    ): Result.Result<
      void,
      EditFailure<
        "InvalidFavorite" | "AlreadyPinned" | "SupportedAppAlreadyPinned" | "PinLimitReached"
      >
    > {
      const snapshot = preferences.get();
      const decoded = decodeShortcut(input);
      if (Result.isFailure(decoded)) return Result.fail(EditFailure.InvalidFavorite());
      const favorite = decoded.success;
      const id = shortcutId(favorite);
      if (snapshot.favorites.some((entry) => shortcutId(entry) === id))
        return Result.fail(EditFailure.AlreadyPinned());
      const catalog = catalogByTarget.get(id);
      if (
        catalog &&
        snapshot.favorites.some((entry) => catalogByTarget.get(shortcutId(entry)) === catalog)
      )
        return Result.fail(EditFailure.SupportedAppAlreadyPinned());
      if (snapshot.favorites.length >= pinLimit)
        return Result.fail(EditFailure.PinLimitReached({ limit: pinLimit }));
      save([...snapshot.favorites, favorite]);
      return Result.void;
    },
    saveCustom(
      input: Favorite,
      previousId?: string,
    ): Result.Result<
      Favorite,
      EditFailure<"InvalidFavorite" | "CustomAppRemoved" | "AppIdInUse" | "CustomAppLimitReached">
    > {
      const snapshot = preferences.get();
      const decoded = decodeFavorite(input);
      if (Result.isFailure(decoded)) return Result.fail(EditFailure.InvalidFavorite());
      const app = decoded.success;
      if (previousId && !snapshot.customApps.some((item) => item.appId === previousId))
        return Result.fail(EditFailure.CustomAppRemoved());
      if (
        catalogByTarget.has(app.appId) ||
        [...snapshot.customApps, ...snapshot.favorites].some(
          (item) => shortcutId(item) === app.appId && app.appId !== previousId,
        )
      )
        return Result.fail(EditFailure.AppIdInUse());
      if (!previousId && snapshot.customApps.length >= customAppLimit)
        return Result.fail(EditFailure.CustomAppLimitReached({ limit: customAppLimit }));
      const customApps = previousId
        ? snapshot.customApps.map((item) => (item.appId === previousId ? app : item))
        : [...snapshot.customApps, app];
      const favorites = snapshot.favorites.map((item) =>
        shortcutId(item) === previousId ? app : item,
      );
      save(favorites, customApps);
      return Result.succeed(app);
    },
    deleteCustom(appId: string): Result.Result<void, EditFailure<"CustomAppRemoved">> {
      const snapshot = preferences.get();
      if (!snapshot.customApps.some((app) => app.appId === appId))
        return Result.fail(EditFailure.CustomAppRemoved());
      save(
        snapshot.favorites.filter((app) => shortcutId(app) !== appId),
        snapshot.customApps.filter((app) => app.appId !== appId),
      );
      return Result.void;
    },
    renameInput(
      input: HdmiFavorite,
    ): Result.Result<void, EditFailure<"InvalidFavorite" | "NotPinned">> {
      const decoded = decodeShortcut(input);
      if (Result.isFailure(decoded)) return Result.fail(EditFailure.InvalidFavorite());
      const { favorites } = preferences.get();
      const index = favorites.findIndex((app) => "inputId" in app && app.inputId === input.inputId);
      if (index < 0) return Result.fail(EditFailure.NotPinned());
      save(favorites.map((item, position) => (position === index ? decoded.success : item)));
      return Result.void;
    },
    remove(appId: string): Result.Result<void, EditFailure<"NotPinned">> {
      const snapshot = preferences.get();
      if (!snapshot.favorites.some((favorite) => shortcutId(favorite) === appId))
        return Result.fail(EditFailure.NotPinned());
      save(snapshot.favorites.filter((favorite) => shortcutId(favorite) !== appId));
      return Result.void;
    },
    move(
      appId: string,
      direction: -1 | 1,
    ): Result.Result<FavoriteMove, EditFailure<"NotPinned" | "CannotMove">> {
      const { favorites } = preferences.get();
      const index = favorites.findIndex((favorite) => shortcutId(favorite) === appId);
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
    selectTarget(
      appId: string,
      target: string,
    ): Result.Result<void, EditFailure<"UnsupportedTarget" | "AlreadyPinned">> {
      const snapshot = preferences.get();
      const catalog = catalogByTarget.get(appId);
      if (!catalog || catalogByTarget.get(target) !== catalog)
        return Result.fail(EditFailure.UnsupportedTarget());
      if (appId === target) return Result.void;
      if (snapshot.favorites.some((app) => shortcutId(app) === target))
        return Result.fail(EditFailure.AlreadyPinned());
      save(
        snapshot.favorites.map((app) =>
          shortcutId(app) === appId ? { name: app.name, appId: target } : app,
        ),
      );
      return Result.void;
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

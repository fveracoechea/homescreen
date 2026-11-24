import { createStore as createPreferenceStore } from "@tanstack/preact-store";
import { parseFavorite, parseFavorites, type Favorite } from "./policy";
import { catalogApps, catalogByTarget } from "./catalog";

const key = "homescreen.launcher.favorites";

interface Snapshot {
  favorites: readonly Favorite[];
  warning: string;
  preview: boolean;
}

function createStore(browser: Window) {
  function read(): Snapshot {
    try {
      const raw = browser.localStorage.getItem(key);
      if (raw === null)
        return {
          favorites: catalogApps.map(({ name, appId }) => ({ name, appId })),
          warning: "",
          preview: true,
        };
      if (raw.length > 65536) throw new Error("Pinned apps storage exceeds its limit");
      const value: unknown = JSON.parse(raw);
      return { favorites: parseFavorites(value).favorites, warning: "", preview: false };
    } catch {
      return {
        favorites: [],
        preview: false,
        warning:
          "Saved pinned apps could not be read. Starting empty; an explicit edit can replace them.",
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
    next.warning = snapshot.warning || next.warning;
    if (JSON.stringify(next) === JSON.stringify(snapshot)) return;
    preferences.setState(() => next);
  }

  function storageChanged(event: StorageEvent) {
    if (event.key !== null && event.key !== key) return;
    try {
      if (event.storageArea !== browser.localStorage) return;
    } catch {
      return;
    }
    reconcile();
  }

  function save(favorites: readonly Favorite[]) {
    let warning = "";
    try {
      browser.localStorage.setItem(key, JSON.stringify(parseFavorites({ version: 1, favorites })));
    } catch {
      warning = "Changes are not saved. Editing still works; the next edit will retry saving.";
    }
    unsaved = warning !== "";
    preferences.setState(() => ({ favorites, warning, preview: false }));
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
    add(input: Favorite) {
      const snapshot = preferences.get();
      let favorite: Favorite;
      try {
        favorite = parseFavorite(input);
      } catch {
        return "Display name must be 1-80 characters; App ID must be 1-256 characters without spaces or control characters.";
      }
      if (snapshot.favorites.some((entry) => entry.appId === favorite.appId))
        return "That App ID is already pinned.";
      const catalog = catalogByTarget.get(favorite.appId);
      if (
        catalog &&
        snapshot.favorites.some((entry) => catalogByTarget.get(entry.appId) === catalog)
      )
        return "That supported app is already pinned.";
      if (snapshot.favorites.length >= 32) return "You can pin at most 32 apps.";
      save([...snapshot.favorites, favorite]);
      return "";
    },
    remove(appId: string) {
      const snapshot = preferences.get();
      if (!snapshot.favorites.some((favorite) => favorite.appId === appId)) return;
      save(snapshot.favorites.filter((favorite) => favorite.appId !== appId));
    },
    move(appId: string, direction: -1 | 1) {
      const snapshot = preferences.get();
      const index = snapshot.favorites.findIndex((favorite) => favorite.appId === appId);
      const favorites = [...snapshot.favorites];
      const favorite = favorites[index];
      const adjacent = favorites[index + direction];
      if (!favorite || !adjacent) return;
      favorites[index] = adjacent;
      favorites[index + direction] = favorite;
      save(favorites);
    },
    selectTarget(appId: string, target: string) {
      const snapshot = preferences.get();
      const catalog = catalogByTarget.get(appId);
      if (!catalog || catalogByTarget.get(target) !== catalog)
        return "Choose a supported launch target.";
      if (appId === target) return "";
      if (snapshot.favorites.some((app) => app.appId === target))
        return "That App ID is already pinned.";
      save(
        snapshot.favorites.map((app) => (app.appId === appId ? { ...app, appId: target } : app)),
      );
      return "";
    },
  };
}

const stores = new WeakMap<Window, ReturnType<typeof createStore>>();

export function favoritesFor(browser: Window) {
  let store = stores.get(browser);
  if (!store) {
    store = createStore(browser);
    stores.set(browser, store);
  }
  return store;
}

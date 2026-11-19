import { configuredFavorite, persistedFavorites, type Favorite } from "./policy";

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
      if (raw === null) return { favorites: [], warning: "", preview: true };
      if (raw.length > 65536) throw new Error("Favorites storage exceeds its limit");
      const value: unknown = JSON.parse(raw);
      return { favorites: persistedFavorites.parse(value).favorites, warning: "", preview: false };
    } catch {
      return {
        favorites: [],
        preview: false,
        warning:
          "Saved favorites could not be read. Starting empty; an explicit edit can replace them.",
      };
    }
  }
  let snapshot = read();
  let unsaved = false;
  const listeners = new Set<() => void>();
  function notify() {
    for (const listener of listeners) listener();
  }
  function reconcile() {
    if (unsaved) return;
    const next = read();
    next.warning = snapshot.warning || next.warning;
    if (JSON.stringify(next) === JSON.stringify(snapshot)) return;
    snapshot = next;
    notify();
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
      browser.localStorage.setItem(
        key,
        JSON.stringify(persistedFavorites.parse({ version: 1, favorites })),
      );
    } catch {
      warning = "Changes are not saved. Editing still works; the next edit will retry saving.";
    }
    snapshot = { favorites, warning, preview: false };
    unsaved = warning !== "";
    notify();
  }
  return {
    getSnapshot: () => snapshot,
    subscribe(this: void, listener: () => void) {
      listeners.add(listener);
      if (listeners.size === 1) {
        browser.addEventListener("storage", storageChanged);
        reconcile();
      }
      return () => {
        listeners.delete(listener);
        if (listeners.size === 0) browser.removeEventListener("storage", storageChanged);
      };
    },
    add(input: Favorite) {
      const result = configuredFavorite.safeParse(input);
      if (!result.success)
        return "Display name must be 1-80 characters; App ID must be 1-256 characters without spaces or control characters.";
      if (snapshot.favorites.some((favorite) => favorite.appId === result.data.appId))
        return "That App ID is already a favorite.";
      if (snapshot.favorites.length >= 32) return "You can configure at most 32 favorites.";
      save([...snapshot.favorites, result.data]);
      return "";
    },
    remove(appId: string) {
      if (!snapshot.favorites.some((favorite) => favorite.appId === appId)) return;
      save(snapshot.favorites.filter((favorite) => favorite.appId !== appId));
    },
    move(appId: string, direction: -1 | 1) {
      const index = snapshot.favorites.findIndex((favorite) => favorite.appId === appId);
      const favorites = [...snapshot.favorites];
      const favorite = favorites[index];
      const adjacent = favorites[index + direction];
      if (!favorite || !adjacent) return;
      favorites[index] = adjacent;
      favorites[index + direction] = favorite;
      save(favorites);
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

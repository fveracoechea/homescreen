import { expect, spyOn, test } from "bun:test";
import { Window } from "happy-dom";
import { PinnedApps } from "./main";

const { favoritesFor } = PinnedApps;

test("only absent storage offers the initial preview; explicit empty selections remain empty", async () => {
  const browser = new Window({ url: "https://desktop.invalid" });
  Object.assign(globalThis, { window: browser });
  try {
    const store = favoritesFor(window);
    expect(store.getSnapshot().preview).toBe(true);
    expect(browser.localStorage.length).toBe(0);
    for (const favorite of store.getSnapshot().favorites) store.remove(favorite.appId);
    store.add({ name: "Netflix", appId: "demo.netflix" });
    expect(store.getSnapshot()).toEqual({
      customApps: [],
      visibility: [],
      favorites: [{ name: "Netflix", appId: "demo.netflix" }],
      preview: false,
      warning: null,
    });
    store.remove("demo.netflix");
    expect(store.getSnapshot()).toEqual({
      customApps: [],
      visibility: [],
      favorites: [],
      preview: false,
      warning: null,
    });
    expect(browser.localStorage.getItem("homescreen.launcher.favorites")).toBe(
      '{"version":1,"favorites":[]}',
    );
    const reloaded = new Window({ url: "https://desktop.invalid" });
    try {
      reloaded.localStorage.setItem(
        "homescreen.launcher.favorites",
        '{"version":1,"favorites":[]}',
      );
      Object.assign(globalThis, { window: reloaded });
      expect(favoritesFor(window).getSnapshot()).toEqual({
        customApps: [],
        visibility: [],
        favorites: [],
        preview: false,
        warning: null,
      });
    } finally {
      await reloaded.happyDOM.close();
    }
  } finally {
    await browser.happyDOM.close();
  }
});

test("explicit edits append, move and remove stable app IDs and reload their exact order", async () => {
  const browser = new Window({ url: "https://desktop.invalid" });
  browser.localStorage.setItem("homescreen.launcher.favorites", '{"version":1,"favorites":[]}');
  Object.assign(globalThis, { window: browser });
  try {
    const store = favoritesFor(window);
    expect(store).toHaveProperty("getSnapshot");
    expect(store.getSnapshot()).toEqual({
      customApps: [],
      visibility: [],
      favorites: [],
      warning: null,
      preview: false,
    });
    expect(store.getSnapshot()).toBe(store.getSnapshot());
    expect(favoritesFor(window)).toBe(store);
    expect(store.add({ name: " Alpha ", appId: " app.a " })).toMatchObject({ _tag: "Success" });
    expect(store.add({ name: "Beta", appId: "app.b" })).toMatchObject({ _tag: "Success" });
    expect(store.add({ name: "Gamma", appId: "app.c" })).toMatchObject({ _tag: "Success" });
    expect(store.move("app.c", -1)).toMatchObject({
      _tag: "Success",
      success: { favorite: { appId: "app.c" }, position: 2, total: 3 },
    });
    expect(store.getSnapshot().favorites.map((item) => item.appId)).toEqual([
      "app.a",
      "app.c",
      "app.b",
    ]);
    store.move("app.a", 1);
    expect(store.getSnapshot().favorites.map((item) => item.appId)).toEqual([
      "app.c",
      "app.a",
      "app.b",
    ]);
    expect(store.remove("app.a")).toMatchObject({ _tag: "Success" });
    expect(store.getSnapshot().favorites).toEqual([
      { name: "Gamma", appId: "app.c" },
      { name: "Beta", appId: "app.b" },
    ]);
    const saved = browser.localStorage.getItem("homescreen.launcher.favorites");
    expect(saved).toBe(
      '{"version":1,"favorites":[{"name":"Gamma","appId":"app.c"},{"name":"Beta","appId":"app.b"}]}',
    );
    const reloaded = new Window({ url: "https://desktop.invalid" });
    try {
      reloaded.localStorage.setItem("homescreen.launcher.favorites", saved ?? "");
      Object.assign(globalThis, { window: reloaded });
      expect(favoritesFor(window).getSnapshot()).toEqual(store.getSnapshot());
    } finally {
      await reloaded.happyDOM.close();
    }
  } finally {
    await browser.happyDOM.close();
  }
});

test("serialized input accepts exactly 65536 code units and rejects otherwise-valid oversized JSON", async () => {
  for (const [length, accepted] of [
    [65536, true],
    [65537, false],
  ] as const) {
    const browser = new Window({ url: "https://desktop.invalid" });
    Object.assign(globalThis, { window: browser });
    const value = '{"version":1,"favorites":[{"name":"Padded","appId":"padded"}]}'.padEnd(length);
    browser.localStorage.setItem("homescreen.launcher.favorites", value);
    try {
      const store = favoritesFor(window);
      expect(store.getSnapshot().favorites).toEqual(
        accepted ? [{ name: "Padded", appId: "padded" }] : [],
      );
      expect(store.getSnapshot().warning).toBe(accepted ? null : "ReadFailed");
      expect(browser.localStorage.getItem("homescreen.launcher.favorites")).toBe(value);
    } finally {
      await browser.happyDOM.close();
    }
  }
});

test("subscription catches pre-subscribe changes and unsaved local edits take precedence over external events", async () => {
  const browser = new Window({ url: "https://desktop.invalid" });
  Object.assign(globalThis, { window: browser });
  const storage = browser.localStorage;
  let fail = false;
  Object.defineProperty(browser, "localStorage", {
    get() {
      if (fail) throw new Error("denied");
      return storage;
    },
  });
  try {
    const store = favoritesFor(window);
    storage.setItem(
      "homescreen.launcher.favorites",
      '{"version":1,"favorites":[{"name":"External","appId":"external"}]}',
    );
    const stop = store.subscribe(() => {});
    expect(store.getSnapshot().favorites).toEqual([{ name: "External", appId: "external" }]);
    fail = true;
    browser.dispatchEvent(
      new browser.StorageEvent("storage", {
        key: "homescreen.launcher.favorites",
        storageArea: storage,
      }),
    );
    expect(store.getSnapshot().favorites).toEqual([{ name: "External", appId: "external" }]);
    store.add({ name: "Local", appId: "local" });
    const unsaved = store.getSnapshot();
    expect(unsaved.warning).toBe("WriteFailed");
    fail = false;
    storage.removeItem("homescreen.launcher.favorites");
    browser.dispatchEvent(
      new browser.StorageEvent("storage", {
        key: "homescreen.launcher.favorites",
        storageArea: storage,
      }),
    );
    expect(store.getSnapshot()).toBe(unsaved);
    stop();
    const resume = store.subscribe(() => {});
    expect(store.getSnapshot()).toBe(unsaved);
    store.remove("external");
    expect(store.getSnapshot()).toEqual({
      customApps: [],
      visibility: [],
      favorites: [{ name: "Local", appId: "local" }],
      warning: null,
      preview: false,
    });
    resume();
  } finally {
    await browser.happyDOM.close();
  }
});

test("one owned-key listener reconciles stable snapshots, notifies edits and releases the last subscriber", async () => {
  const browser = new Window({ url: "https://desktop.invalid" });
  Object.assign(globalThis, { window: browser });
  const added = spyOn(browser, "addEventListener");
  const removed = spyOn(browser, "removeEventListener");
  try {
    const store = favoritesFor(window);
    let calls = 0;
    const stop = store.subscribe(() => {
      calls += 1;
    });
    const stopSecond = store.subscribe(() => {
      calls += 1;
    });
    expect(added.mock.calls.filter(([type]) => type === "storage")).toHaveLength(1);
    store.add({ name: "Alpha", appId: "a" });
    expect(calls).toBe(2);
    const before = store.getSnapshot();
    function event(key: string | null, storageArea = browser.localStorage) {
      const changed = new browser.StorageEvent("storage", { storageArea });
      Object.defineProperty(changed, "key", { value: key });
      browser.dispatchEvent(changed);
    }

    event("unrelated");
    event("homescreen.launcher.favorites", browser.sessionStorage);
    event("homescreen.launcher.favorites");
    expect(store.getSnapshot()).toBe(before);
    expect(calls).toBe(2);
    browser.localStorage.setItem(
      "homescreen.launcher.favorites",
      '{"version":1,"favorites":[{"name":"External","appId":"external"}]}',
    );
    event("unrelated");
    event("homescreen.launcher.favorites", browser.sessionStorage);
    expect(store.getSnapshot()).toBe(before);
    expect(calls).toBe(2);
    event("homescreen.launcher.favorites");
    expect(store.getSnapshot().favorites).toEqual([{ name: "External", appId: "external" }]);
    expect(calls).toBe(4);
    stop();
    expect(removed.mock.calls.filter(([type]) => type === "storage")).toHaveLength(0);
    stopSecond();
    expect(removed.mock.calls.filter(([type]) => type === "storage")).toHaveLength(1);
    browser.localStorage.removeItem("homescreen.launcher.favorites");
    event(null);
    expect(calls).toBe(4);
    const resume = store.subscribe(() => {
      calls += 1;
    });
    expect(store.getSnapshot().favorites.map((app) => app.name)).toEqual([
      "YouTube",
      "Netflix",
      "Prime Video",
      "Spotify",
      "HBO Max",
      "Aurora",
      "ViX",
      "Peacock",
      "Twitch",
      "Homebrew Channel",
      "LG Content Store",
    ]);
    expect(calls).toBe(5);
    browser.localStorage.setItem("homescreen.launcher.favorites", "bad");
    event(null);
    expect(store.getSnapshot().warning).toBe("ReadFailed");
    browser.localStorage.removeItem("homescreen.launcher.favorites");
    event(null);
    expect(store.getSnapshot().warning).toBe("ReadFailed");
    store.add({ name: "Saved", appId: "saved" });
    expect(store.getSnapshot().warning).toBeNull();
    resume();
  } finally {
    added.mockRestore();
    removed.mockRestore();
    await browser.happyDOM.close();
  }
});

test("rejected inputs, duplicates, full lists and impossible moves leave storage and snapshots untouched", async () => {
  const browser = new Window({ url: "https://desktop.invalid" });
  browser.localStorage.setItem("homescreen.launcher.favorites", '{"version":1,"favorites":[]}');
  Object.assign(globalThis, { window: browser });
  try {
    const store = favoritesFor(window);
    store.add({ name: "Alpha", appId: "app.a" });
    const before = store.getSnapshot();
    const saved = browser.localStorage.getItem("homescreen.launcher.favorites");
    expect(store.add({ name: "", appId: "bad" })).toMatchObject({
      _tag: "Failure",
      failure: { _tag: "InvalidFavorite" },
    });
    expect(store.add({ name: "Other", appId: " app.a " })).toMatchObject({
      _tag: "Failure",
      failure: { _tag: "AlreadyPinned" },
    });
    for (const direction of [-1, 1] as const) {
      expect(store.move("app.a", direction)).toMatchObject({
        _tag: "Failure",
        failure: { _tag: "CannotMove" },
      });
    }
    expect(store.move("missing", 1)).toMatchObject({
      _tag: "Failure",
      failure: { _tag: "NotPinned" },
    });
    expect(store.remove("missing")).toMatchObject({
      _tag: "Failure",
      failure: { _tag: "NotPinned" },
    });
    expect(store.getSnapshot()).toBe(before);
    expect(browser.localStorage.getItem("homescreen.launcher.favorites")).toBe(saved);
    for (let index = 1; index < 32; index += 1) store.add({ name: "App", appId: `id.${index}` });
    const full = store.getSnapshot();
    expect(store.add({ name: "Extra", appId: "extra" })).toMatchObject({
      _tag: "Failure",
      failure: { _tag: "PinLimitReached", limit: 32 },
    });
    expect(store.getSnapshot()).toBe(full);
  } finally {
    await browser.happyDOM.close();
  }
});

test("custom edits keep pins in place and rejected edits and deletes leave preferences untouched", async () => {
  const browser = new Window({ url: "https://desktop.invalid" });
  Object.assign(globalThis, { window: browser });
  const key = "homescreen.launcher.favorites";
  browser.localStorage.setItem(key, '{"version":1,"favorites":[]}');
  try {
    const store = favoritesFor(window);
    const app = { name: "Player", appId: "owner.player" };
    expect(store.saveCustom(app)).toMatchObject({ _tag: "Success", success: app });
    store.add(app);

    const before = store.getSnapshot();
    const saved = browser.localStorage.getItem(key);
    expect(store.saveCustom({ ...app, appId: "netflix" }, app.appId)).toMatchObject({
      _tag: "Failure",
      failure: { _tag: "AppIdInUse" },
    });
    expect(store.saveCustom({ ...app, name: " " }, app.appId)).toMatchObject({
      _tag: "Failure",
      failure: { _tag: "InvalidFavorite" },
    });
    expect(store.deleteCustom("owner.missing")).toMatchObject({
      _tag: "Failure",
      failure: { _tag: "CustomAppRemoved" },
    });
    expect(store.getSnapshot()).toBe(before);
    expect(browser.localStorage.getItem(key)).toBe(saved);

    const updated = { name: "New Player", appId: "owner.updated" };
    expect(store.saveCustom({ ...updated, appId: " owner.updated " }, app.appId)).toMatchObject({
      _tag: "Success",
      success: updated,
    });
    expect(store.getSnapshot().favorites).toEqual([updated]);
    expect(store.getSnapshot().customApps).toEqual([updated]);
    expect(store.deleteCustom(updated.appId)).toMatchObject({ _tag: "Success" });
    const afterDelete = store.getSnapshot();
    expect(store.saveCustom(updated, updated.appId)).toMatchObject({
      _tag: "Failure",
      failure: { _tag: "CustomAppRemoved" },
    });
    expect(store.getSnapshot()).toBe(afterDelete);
    expect(afterDelete.favorites).toEqual([]);
    expect(afterDelete.customApps).toEqual([]);
    expect(browser.localStorage.getItem(key)).toBe('{"version":1,"favorites":[]}');
  } finally {
    await browser.happyDOM.close();
  }
});

test("a full custom list rejects another app but still permits corrections", async () => {
  const browser = new Window({ url: "https://desktop.invalid" });
  Object.assign(globalThis, { window: browser });
  const key = "homescreen.launcher.favorites";
  const saved = JSON.stringify({
    version: 2,
    favorites: [],
    customApps: Array.from({ length: 128 }, (_, index) => ({
      name: "Player",
      appId: `owner.${index}`,
    })),
  });
  browser.localStorage.setItem(key, saved);
  try {
    const store = favoritesFor(window);
    const before = store.getSnapshot();
    expect(store.saveCustom({ name: "Extra", appId: "owner.extra" })).toMatchObject({
      _tag: "Failure",
      failure: { _tag: "CustomAppLimitReached", limit: 128 },
    });
    expect(store.getSnapshot()).toBe(before);
    expect(browser.localStorage.getItem(key)).toBe(saved);
    const updated = { name: "Renamed", appId: "owner.0" };
    expect(store.saveCustom(updated, updated.appId)).toMatchObject({
      _tag: "Success",
      success: updated,
    });
    expect(store.getSnapshot().customApps).toHaveLength(128);
    expect(store.getSnapshot().customApps[0]).toEqual(updated);
  } finally {
    await browser.happyDOM.close();
  }
});

test("invalid preferences recover without rewriting storage or reading unrelated keys", async () => {
  for (const raw of [
    "{",
    "null",
    "{}",
    "[]",
    '{"version":"1","favorites":[]}',
    '{"version":3,"favorites":[]}',
    '{"version":2,"favorites":[]}',
    '{"version":1,"favorites":[],"extra":true}',
    '{"version":1,"favorites":[{"name":"A","appId":""}]}',
    '{"version":1,"favorites":[{"name":"A","appId":"id"},{"name":"B","appId":" id "}]}',
    '{"version":2,"favorites":[],"customApps":[{"name":"Max","appId":"com.hbo.hbomax"}]}',
    '{"version":2,"favorites":[],"customApps":[{"name":"A","appId":"id"},{"name":"B","appId":" id "}]}',
    '{"version":2,"favorites":[],"customApps":[{"name":"A","appId":"id","extra":true}]}',
    JSON.stringify({
      version: 1,
      favorites: Array.from({ length: 33 }, (_, index) => ({ name: "App", appId: `id.${index}` })),
    }),
    JSON.stringify({
      version: 2,
      favorites: [],
      customApps: Array.from({ length: 129 }, (_, index) => ({
        name: "App",
        appId: `id.${index}`,
      })),
    }),
    " ".repeat(65537),
  ]) {
    const browser = new Window({ url: "https://desktop.invalid" });
    Object.assign(globalThis, { window: browser });
    browser.localStorage.setItem("homescreen.launcher.favorites", raw);
    browser.localStorage.setItem("unrelated", "preserve");
    const read = spyOn(browser.Storage.prototype, "getItem");
    const write = spyOn(browser.Storage.prototype, "setItem");
    try {
      const store = favoritesFor(window);
      expect(store.getSnapshot().favorites).toEqual([]);
      expect(store.getSnapshot().customApps).toEqual([]);
      expect(store.getSnapshot().preview).toBe(false);
      expect(store.getSnapshot().warning).toBe("ReadFailed");
      expect(read.mock.calls).toEqual([["homescreen.launcher.favorites"]]);
      expect(write).not.toHaveBeenCalled();
      expect(browser.localStorage.getItem("homescreen.launcher.favorites")).toBe(raw);
      expect(store.add({ name: "Recovery", appId: "recovery" })).toMatchObject({ _tag: "Success" });
      expect(store.getSnapshot().warning).toBeNull();
      expect(browser.localStorage.getItem("unrelated")).toBe("preserve");
    } finally {
      read.mockRestore();
      write.mockRestore();
      await browser.happyDOM.close();
    }
  }
});

test("denied reads and quota writes keep accepted editing usable and warn until a real save", async () => {
  const browser = new Window({ url: "https://desktop.invalid" });
  Object.assign(globalThis, { window: browser });
  let denyRead = true;
  let denyWrite = true;
  let saved: string | null = null;
  Object.defineProperty(browser, "localStorage", {
    value: {
      getItem() {
        if (denyRead) throw new Error("denied");
        return saved;
      },
      setItem(_key: string, value: string) {
        if (denyWrite) throw new Error("quota");
        saved = value;
      },
    },
  });
  try {
    const store = favoritesFor(window);
    expect(store.getSnapshot().warning).toBe("ReadFailed");
    expect(store.add({ name: "Alpha", appId: "a" })).toMatchObject({ _tag: "Success" });
    expect(store.getSnapshot().favorites).toEqual([{ name: "Alpha", appId: "a" }]);
    expect(store.getSnapshot().warning).toBe("WriteFailed");
    denyRead = false;
    const before = store.getSnapshot();
    expect(store.add({ name: "Duplicate", appId: "a" })).toMatchObject({
      _tag: "Failure",
      failure: { _tag: "AlreadyPinned" },
    });
    expect(store.getSnapshot()).toBe(before);
    store.add({ name: "Beta", appId: "b" });
    store.move("b", -1);
    expect(store.getSnapshot().favorites.map((item) => item.appId)).toEqual(["b", "a"]);
    expect(store.getSnapshot().warning).toBe("WriteFailed");
    denyWrite = false;
    store.remove("a");
    expect(store.getSnapshot()).toEqual({
      customApps: [],
      visibility: [],
      favorites: [{ name: "Beta", appId: "b" }],
      warning: null,
      preview: false,
    });
    expect(browser.localStorage.getItem("homescreen.launcher.favorites")).toBe(
      '{"version":1,"favorites":[{"name":"Beta","appId":"b"}]}',
    );
  } finally {
    await browser.happyDOM.close();
  }
});

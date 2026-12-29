import { expect, test } from "bun:test";
import { Window } from "happy-dom";
import { Preferences } from "./preferences";
import { parseFavorite, type Favorite, type ShortcutInput } from "../schemas";

interface PreferencesData {
  favorites: readonly ShortcutInput[];
  customApps: readonly Favorite[];
  visibility?: readonly { appId: string; hidden: boolean }[];
}

test("loads v1 favorites in saved order without replacing alternate targets or rewriting storage", async () => {
  const browser = new Window();
  const key = "homescreen.launcher.favorites";
  const raw =
    '{"version":1,"favorites":[{"name":"  My Max  ","appId":"com.hbo.hbomax"},{"name":"Local","appId":"app.local"}]}';
  try {
    browser.localStorage.setItem(key, raw);
    expect(Preferences.read(browser.localStorage)).toEqual<PreferencesData>({
      favorites: [
        { name: "My Max", appId: "com.hbo.hbomax" },
        { name: "Local", appId: "app.local" },
      ],
      customApps: [],
    });
    expect(browser.localStorage.getItem(key)).toBe(raw);
  } finally {
    await browser.happyDOM.close();
  }
});

test("loads v2 custom apps in order without filling intentionally empty favorites", async () => {
  const browser = new Window();
  try {
    browser.localStorage.setItem(
      "homescreen.launcher.favorites",
      '{"version":2,"favorites":[],"customApps":[{"name":"Zeta","appId":"app.z"},{"name":"Alpha","appId":"app.a"}]}',
    );
    expect(Preferences.read(browser.localStorage)).toEqual<PreferencesData>({
      favorites: [],
      customApps: [
        { name: "Zeta", appId: "app.z" },
        { name: "Alpha", appId: "app.a" },
      ],
    });
  } finally {
    await browser.happyDOM.close();
  }
});

test("writes v2 preferences synchronously for the next launcher session", async () => {
  const browser = new Window();
  const reloaded = new Window();
  const key = "homescreen.launcher.favorites";
  try {
    const local = parseFavorite({ name: "Local", appId: "app.local" });
    Preferences.write(browser.localStorage, {
      favorites: [local, parseFavorite({ name: "My Max", appId: "com.hbo.hbomax" })],
      customApps: [local],
    });
    const raw = browser.localStorage.getItem(key);
    expect(raw).toBe(
      '{"version":2,"favorites":[{"name":"Local","appId":"app.local"},{"name":"My Max","appId":"com.hbo.hbomax"}],"customApps":[{"name":"Local","appId":"app.local"}]}',
    );
    reloaded.localStorage.setItem(key, raw ?? "");
    expect(Preferences.read(reloaded.localStorage)).toEqual<PreferencesData>({
      favorites: [
        { name: "Local", appId: "app.local" },
        { name: "My Max", appId: "com.hbo.hbomax" },
      ],
      customApps: [{ name: "Local", appId: "app.local" }],
    });
  } finally {
    await Promise.all([browser.happyDOM.close(), reloaded.happyDOM.close()]);
  }
});

test.each([2, 3])(
  "v%i preferences keep saved pins when custom apps are promoted to the catalog",
  async (version) => {
    const browser = new Window();
    const homebrew = { name: "My Homebrew", appId: "org.webosbrew.hbchannel" };
    const store = { name: "My Store", appId: "com.webos.app.discovery" };
    const local = { name: "Local", appId: "app.local" };
    const v3Fields = version === 3 ? { visibility: [{ appId: store.appId, hidden: true }] } : {};
    const raw = JSON.stringify({
      version,
      favorites: [local, homebrew, store],
      customApps: [homebrew, store, local],
      ...v3Fields,
    });
    try {
      browser.localStorage.setItem(Preferences.key, raw);
      expect(Preferences.read(browser.localStorage)).toEqual<PreferencesData>({
        favorites: [local, homebrew, store],
        customApps: [local],
        ...v3Fields,
      });
      expect(browser.localStorage.getItem(Preferences.key)).toBe(raw);
    } finally {
      await browser.happyDOM.close();
    }
  },
);

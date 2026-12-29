import "../../../testing/dom";
import { expect, test } from "bun:test";
import { Window } from "happy-dom";
import { createRoot } from "react-dom/client";
import { act } from "react";
import { Favorites, Picker } from "./favorites";
import { PinnedApps, type InventoryState } from "../pinned-apps/main";
import type { Favorite, ShortcutInput } from "../schemas";

const key = "homescreen.launcher.favorites";

interface EditorFixture {
  favorites?: Favorite[];
  inventory?: InventoryState;
  run(
    this: void,
    root: HTMLDivElement,
    browser: Window,
    remount: () => Promise<void>,
  ): Promise<void>;
}

async function editor(input: EditorFixture) {
  const { favorites, inventory, run } = input;
  const browser = new Window({ url: "https://desktop.invalid" });
  Object.assign(globalThis, { document: browser.document, window: browser });
  if (favorites) browser.localStorage.setItem(key, JSON.stringify({ version: 1, favorites }));
  const root = document.createElement("div");
  const rootView = createRoot(root);
  document.body.append(root);
  try {
    await act(async () =>
      rootView.render(inventory ? <Picker inventory={inventory} /> : <Favorites />),
    );
    await run(root, browser, async () => {
      await act(async () => rootView.render(null));
      await act(async () => rootView.render(<Favorites />));
    });
  } finally {
    await act(async () => rootView.unmount());
    await browser.happyDOM.close();
  }
}

async function click(root: HTMLElement, label: string) {
  const button = [...root.querySelectorAll("button")].find(
    (item) => item.getAttribute("aria-label") === label,
  );
  if (!button) throw new Error(`Missing ${label}`);
  await act(async () => {
    button.focus();
    button.click();
  });
}

function names(root: HTMLElement, list: string) {
  return [...root.querySelectorAll(`[aria-label="${list}"] li h3`)].map((item) => item.textContent);
}

async function openCatalog(root: HTMLElement) {
  await act(async () => root.querySelector<HTMLButtonElement>("#add-apps")?.click());
}

test("empty editor offers searchable A-Z preview apps without name/ID entry or automatic saves", async () => {
  await editor({
    favorites: [],
    async run(root, browser) {
      expect(root.querySelector("#favorites-heading")?.textContent).toBe("Pinned apps");
      expect(root.querySelectorAll("input").length).toBe(0);
      expect(names(root, "Available apps")).toEqual([]);
      await openCatalog(root);
      expect(root.querySelectorAll("input").length).toBe(1);
      expect(root.querySelector('label[for="app-search"]')?.textContent).toBe(
        "Search available apps",
      );
      expect(root.querySelector("#app-picker output")?.textContent).toContain(
        "Simulated apps for this desktop preview",
      );
      expect(names(root, "Available apps")).toEqual([
        "Aurora",
        "HBO Max",
        "Homebrew Channel",
        "LG Content Store",
        "Netflix",
        "Peacock",
        "Prime Video",
        "Spotify",
        "Twitch",
        "ViX",
        "YouTube",
      ]);
      expect(names(root, "Pinned apps")).toEqual([]);
      expect(browser.localStorage.getItem(key)).toBe('{"version":1,"favorites":[]}');
      expect(root.querySelectorAll("img")).toHaveLength(9);
    },
  });
});

test("search matches display names, no results is distinct, clear restores search focus", async () => {
  await editor({
    favorites: [],
    async run(root) {
      await openCatalog(root);
      const search = root.querySelector<HTMLInputElement>("#app-search");
      if (!search) throw new Error("Missing search");
      for (const [term, expected] of [
        ["  p  ", ["Peacock", "Prime Video", "Spotify"]],
        ["demo.apple", []],
      ] as const) {
        await act(async () => {
          search.value = term;
          search.dispatchEvent(new window.Event("input", { bubbles: true }));
        });
        expect(names(root, "Available apps")).toEqual([...expected]);
      }
      expect(root.textContent).toContain("No apps match");
      await click(root, "Clear search");
      expect(search.value).toBe("");
      expect(document.activeElement?.id).toBe("app-search");
      expect(names(root, "Available apps")).toHaveLength(11);
    },
  });
});

test("pin/unpin moves between disjoint lists, saves exact order and restores focus", async () => {
  await editor({
    favorites: [],
    async run(root, browser, remount) {
      await openCatalog(root);
      await click(root, "Pin Netflix");
      expect(document.activeElement?.getAttribute("aria-label")).toBe("Pin Peacock");
      await click(root, "Pin Aurora");
      expect(names(root, "Pinned apps")).toEqual(["Netflix", "Aurora"]);
      expect(names(root, "Available apps")).not.toContain("Netflix");
      expect(names(root, "Available apps")).not.toContain("Aurora");
      await click(root, "Unpin Netflix");
      expect(document.activeElement?.getAttribute("aria-label")).toBe("Unpin Aurora");
      await click(root, "Unpin Aurora");
      expect(document.activeElement?.getAttribute("aria-label")).toBe("Pin Aurora");
      expect(browser.localStorage.getItem(key)).toBe('{"version":1,"favorites":[]}');
      await remount();
      expect(names(root, "Pinned apps")).toEqual([]);
    },
  });
});

test("localized apps with the same name remain searchable and are excluded only by pinned ID", async () => {
  await editor({
    favorites: [{ name: "My music", appId: "music.a" }],
    inventory: {
      availability: "available",
      installedIds: new Set(["music.a", "music.b", "music.c"]),
      apps: [
        { name: "Música", appId: "music.a", classification: "installed", homeShortcut: true },
        { name: "Música", appId: "music.b", classification: "installed", homeShortcut: true },
        { name: "Other", appId: "music.c", classification: "installed", homeShortcut: true },
      ],
    },
    async run(root) {
      await openCatalog(root);
      const search = root.querySelector<HTMLInputElement>("#app-search");
      if (!search) throw new Error("Missing search");
      await act(async () => {
        search.value = " MÚS ";
        search.dispatchEvent(new window.Event("input", { bubbles: true }));
      });
      expect(names(root, "Pinned apps")).toEqual(["My music"]);
      expect(names(root, "Available apps")).toEqual(["Música"]);
      expect(
        root.querySelector<HTMLButtonElement>('[aria-label="Pin Música"]')?.dataset.appId,
      ).toBe("music.b");
    },
  });
});

test("a full picker preserves existing shortcuts and can pin after space is freed", async () => {
  const legacy = { name: `<b>${"N".repeat(73)}</b>`, appId: "i".repeat(256) };
  const favorites = [
    legacy,
    ...Array.from({ length: 31 }, (_, index) => ({
      name: `Saved ${index}`,
      appId: `saved.${index}`,
    })),
  ];
  await editor({
    favorites,
    async run(root, browser) {
      expect(names(root, "Pinned apps")[0]).toBe(legacy.name);
      expect(root.querySelector('[aria-label="Pinned apps"] b')).toBeNull();
      await openCatalog(root);
      await click(root, "Pin Netflix");
      expect(root.querySelector('[role="alert"]')?.textContent).toBe(
        "You can pin at most 32 apps.",
      );
      expect(PinnedApps.preferences.read(browser.localStorage)?.favorites).toEqual<
        readonly ShortcutInput[]
      >(favorites);
      await click(root, "Unpin Saved 0");
      await click(root, "Pin Netflix");
      expect(root.querySelector('[role="alert"]')).toBeNull();
      expect(PinnedApps.preferences.read(browser.localStorage)?.favorites).toEqual<
        readonly ShortcutInput[]
      >([legacy, ...favorites.slice(2), { name: "Netflix", appId: "netflix" }]);
    },
  });
});

test("reordering does not wrap, disables edges, preserves identity and focuses enabled controls", async () => {
  const favorites = ["Alpha", "Beta", "Gamma"].map((name) => ({ name, appId: name }));
  await editor({
    favorites,
    async run(root, browser, remount) {
      expect(
        root.querySelector<HTMLButtonElement>('[aria-label="Move Alpha earlier"]')?.disabled,
      ).toBe(true);
      expect(
        root.querySelector<HTMLButtonElement>('[aria-label="Move Gamma later"]')?.disabled,
      ).toBe(true);
      await click(root, "Move Beta earlier");
      expect(names(root, "Pinned apps")).toEqual(["Beta", "Alpha", "Gamma"]);
      expect(document.activeElement?.getAttribute("aria-label")).toBe("Move Beta later");
      await click(root, "Move Beta later");
      await click(root, "Move Beta later");
      expect(document.activeElement?.getAttribute("aria-label")).toBe("Move Beta earlier");
      expect(names(root, "Pinned apps")).toEqual(["Alpha", "Gamma", "Beta"]);
      expect(PinnedApps.preferences.read(browser.localStorage)?.favorites).toEqual<
        readonly ShortcutInput[]
      >(["Alpha", "Gamma", "Beta"].map((name) => ({ name, appId: name })));
      await remount();
      expect(names(root, "Pinned apps")).toEqual(["Alpha", "Gamma", "Beta"]);
    },
  });
});

test("a move from a stale row does not announce success after the pin was removed", async () => {
  await editor({
    favorites: [
      { name: "Alpha", appId: "a" },
      { name: "Beta", appId: "b" },
    ],
    async run(root, browser) {
      const earlier = root.querySelector<HTMLButtonElement>('[aria-label="Move Beta earlier"]');
      expect(earlier?.disabled).toBe(false);
      await act(async () => {
        browser.localStorage.setItem(
          key,
          '{"version":1,"favorites":[{"name":"Alpha","appId":"a"}]}',
        );
        browser.dispatchEvent(
          new browser.StorageEvent("storage", {
            key,
            storageArea: browser.localStorage,
          }),
        );
        earlier?.click();
      });
      expect(names(root, "Pinned apps")).toEqual(["Alpha"]);
      expect(root.textContent).toContain("That app is no longer pinned.");
      expect(root.textContent).not.toContain("moved to position");
    },
  });
});

test("unpinning a renamed shortcut focuses its matching inventory result even when saving fails", async () => {
  for (const denied of [false, true]) {
    await editor({
      favorites: [{ name: "Living room", appId: "netflix" }],
      async run(root, browser) {
        await openCatalog(root);
        const search = root.querySelector<HTMLInputElement>("#app-search");
        if (!search) throw new Error("Missing search");
        const storage = browser.localStorage;
        const saved = storage.getItem(key);
        await act(async () => {
          search.value = "net";
          search.dispatchEvent(new window.Event("input", { bubbles: true }));
        });
        expect(names(root, "Pinned apps")).toEqual(["Living room"]);
        expect(names(root, "Available apps")).toEqual([]);
        expect(storage.getItem(key)).toBe(saved);
        if (denied) {
          Object.defineProperty(browser, "localStorage", {
            get() {
              throw new Error("denied");
            },
          });
        }
        await click(root, "Unpin Living room");
        expect(names(root, "Available apps")).toEqual(["Netflix"]);
        expect(names(root, "Pinned apps")).toEqual([]);
        expect(document.activeElement?.getAttribute("aria-label")).toBe("Pin Netflix");
        expect(storage.getItem(key)).toBe(denied ? saved : '{"version":1,"favorites":[]}');
        if (denied) expect(root.querySelector("output")?.textContent).toContain("not saved");
      },
    });
  }
});

test("an unpin from a stale view does not claim to remove an externally unpinned app", async () => {
  const external = '{"version":1,"favorites":[]}';
  await editor({
    favorites: [{ name: "Player", appId: "owner.player" }],
    async run(root, browser) {
      const unpin = root.querySelector<HTMLButtonElement>('[aria-label="Unpin Player"]');
      if (!unpin) throw new Error("Missing Unpin Player button");
      await act(async () => {
        unpin.focus();
        browser.localStorage.setItem(key, external);
        browser.dispatchEvent(
          new browser.StorageEvent("storage", { key, storageArea: browser.localStorage }),
        );
        unpin.click();
      });
      expect(root.querySelector('[role="alert"]')?.textContent).toBe(
        "That app is no longer pinned.",
      );
      expect(root.textContent).not.toContain("Player unpinned.");
      expect(document.activeElement?.id).toBe("add-apps");
      expect(browser.localStorage.getItem(key)).toBe(external);
    },
  });
});

test("legacy pins preserve configured names/IDs/order and render text safely", async () => {
  const appId = 'app.[a]"#b:c\\d';
  const favorites = [
    { name: "<b>My app</b>", appId },
    { name: "My Netflix", appId: "netflix" },
  ];
  await editor({
    favorites,
    async run(root, browser) {
      expect(names(root, "Pinned apps")).toEqual(["<b>My app</b>", "My Netflix"]);
      expect(root.querySelector("li b")).toBeNull();
      expect(root.textContent).not.toContain("Checking installation");
      await openCatalog(root);
      expect(names(root, "Available apps")).not.toContain("Netflix");
      const buttons = [
        ...root.querySelectorAll<HTMLButtonElement>('[aria-label="Pinned apps"] button'),
      ].filter((button) => button.dataset.navItem === appId);
      expect(buttons.map((button) => button.dataset.navId)).toEqual(
        ["earlier", "later", "remove", "visibility"].map((action) =>
          JSON.stringify([appId, action]),
        ),
      );
      await click(root, "Pin YouTube");
      expect(PinnedApps.preferences.read(browser.localStorage)?.favorites.slice(0, 2)).toEqual<
        readonly ShortcutInput[]
      >(favorites);
    },
  });
});

test("external deletion restores next, nearest previous, then Add apps without stealing search focus", async () => {
  const favorites = ["Alpha", "Beta", "Gamma"].map((name) => ({ name, appId: name }));
  await editor({
    favorites,
    async run(root, browser) {
      async function replace(next: Favorite[]) {
        await act(async () => {
          browser.localStorage.setItem(key, JSON.stringify({ version: 1, favorites: next }));
          browser.dispatchEvent(
            new browser.StorageEvent("storage", { key, storageArea: browser.localStorage }),
          );
        });
      }

      root.querySelector<HTMLButtonElement>('[aria-label="Unpin Beta"]')?.focus();
      await replace(favorites.filter((app) => app.name !== "Beta"));
      expect(document.activeElement?.getAttribute("aria-label")).toBe("Unpin Gamma");
      await replace(favorites.filter((app) => app.name === "Alpha"));
      expect(document.activeElement?.getAttribute("aria-label")).toBe("Unpin Alpha");
      await replace([]);
      expect(document.activeElement?.id).toBe("add-apps");
      await replace(favorites);
      await openCatalog(root);
      root.querySelector<HTMLInputElement>("#app-search")?.focus();
      await replace([]);
      expect(document.activeElement?.id).toBe("app-search");
    },
  });
});

test("failed saves remain editable across remount and the next edit retries", async () => {
  await editor({
    favorites: [],
    async run(root, browser, remount) {
      await openCatalog(root);
      const storage = browser.localStorage;
      Object.defineProperty(browser, "localStorage", {
        get() {
          throw new Error("denied");
        },
        configurable: true,
      });
      await click(root, "Pin Netflix");
      expect(root.querySelector("output")?.textContent).toContain("not saved");
      await remount();
      expect(names(root, "Pinned apps")).toEqual(["Netflix"]);
      expect(root.querySelector("output")?.textContent).toContain("not saved");
      Object.defineProperty(browser, "localStorage", { value: storage });
      await openCatalog(root);
      await click(root, "Pin Peacock");
      expect(root.querySelector("output")?.textContent).not.toContain("not saved");
      expect(storage.getItem(key)).toContain("com.peacock.tv");
    },
  });
});

test("unavailable and empty inventories retain pins without preview substitution", async () => {
  for (const inventory of [
    { availability: "loading" },
    { availability: "error" },
    { availability: "denied" },
    { availability: "unsupported" },
    { availability: "unconfigured" },
    { availability: "available", apps: [], installedIds: new Set(["old"]) },
  ] satisfies InventoryState[]) {
    await editor({
      favorites: [{ name: "Old app", appId: "old" }],
      inventory,
      async run(root) {
        await openCatalog(root);
        expect(names(root, "Pinned apps")).toEqual(["Old app"]);
        expect(names(root, "Available apps")).toEqual([]);
        expect(root.textContent).not.toContain("uninstalled");
        expect(root.textContent?.includes("No apps to add.")).toBe(
          inventory.availability === "available",
        );
      },
    });
  }
});

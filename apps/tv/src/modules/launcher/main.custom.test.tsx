import "../../testing/dom";
import { expect, test } from "bun:test";
import { Window } from "happy-dom";
import { createRoot } from "react-dom/client";
import { act } from "react";
import { Launcher } from "./main";
import type { TvAdapter } from "./main";
import { Navigation } from "../navigation/main";

async function setup(raw = '{"version":1,"favorites":[]}', adapter?: TvAdapter) {
  const browser = new Window({ url: "https://desktop.invalid" });
  Object.assign(globalThis, {
    document: browser.document,
    window: browser,
    Event: browser.Event,
    KeyboardEvent: browser.KeyboardEvent,
  });
  browser.localStorage.setItem("homescreen.launcher.favorites", raw);
  const root = document.createElement("div");
  const rootView = createRoot(root);
  document.body.append(root);
  await act(async () =>
    rootView.render(
      <Navigation.UI.Scope path="/favorites">
        <Launcher.UI.Apps {...(adapter ? { adapter } : {})} />
        <Launcher.UI.Favorites {...(adapter ? { adapter } : {})} />
      </Navigation.UI.Scope>,
    ),
  );
  async function click(label: string) {
    const button = [...root.querySelectorAll("button")].find(
      (item) => (item.getAttribute("aria-label") ?? item.textContent?.trim()) === label,
    );
    if (!button) throw new Error(`Missing ${label}. UI: ${root.textContent}`);
    await act(async () => {
      button.click();
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
  }

  async function fill(id: string, value: string) {
    const input = root.querySelector<HTMLInputElement>(`#${id}`);
    expect(input !== null).toBe(true);
    await act(async () => {
      if (!input) return;
      input.value = value;
      input.dispatchEvent(new Event("input", { bubbles: true }));
    });
  }

  async function close() {
    await act(async () => rootView.unmount());
    await browser.happyDOM.close();
  }

  function updateSavedApps(raw: string) {
    const key = "homescreen.launcher.favorites";
    browser.localStorage.setItem(key, raw);
    const event = new browser.StorageEvent("storage", { storageArea: browser.localStorage });
    Object.defineProperty(event, "key", { value: key });
    browser.dispatchEvent(event);
  }

  return { browser, root, click, fill, close, updateSavedApps };
}

test("OK leaves native text editing and D-pad navigation reaches custom form actions", async () => {
  const ui = await setup();
  function key(value: string, options: KeyboardEventInit = {}) {
    const event = new KeyboardEvent("keydown", {
      key: value,
      bubbles: true,
      cancelable: true,
      ...options,
    });
    act(() => {
      document.activeElement?.dispatchEvent(event);
    });
    return event.defaultPrevented;
  }

  try {
    await ui.click("Add custom app");
    await ui.fill("custom-name", "Player");
    expect(key("ArrowRight")).toBe(false);
    expect(document.activeElement?.id).toBe("custom-name");
    expect(key("Enter", { isComposing: true })).toBe(false);
    expect(key("Enter", { ctrlKey: true })).toBe(false);
    expect(key("Enter")).toBe(true);
    expect(document.activeElement?.id).toBe("custom-app-id");
    await ui.fill("custom-app-id", "owner.player");
    expect(key("ArrowDown")).toBe(false);
    expect(key("Enter")).toBe(true);
    expect(document.activeElement?.getAttribute("data-nav-id")).toBe("check-custom-app");
    key("ArrowRight");
    expect(document.activeElement?.getAttribute("data-nav-id")).toBe("save-custom-app");
    key("ArrowRight");
    expect(document.activeElement?.getAttribute("data-nav-id")).toBe("cancel-custom-app");
    key("ArrowUp");
    expect(document.activeElement?.id).toBe("custom-app-id");
    await ui.fill("custom-app-id", "");
    key("Enter");
    expect(document.activeElement?.getAttribute("data-nav-id")).toBe("save-custom-app");
    await ui.click("Cancel");
    expect(document.activeElement?.textContent?.trim()).toBe("Add custom app");
  } finally {
    await ui.close();
  }
});

test("a custom definition can be saved, pinned, launched and restored without markup", async () => {
  const ui = await setup();
  try {
    await ui.click("Add custom app");
    expect(document.activeElement?.id).toBe("custom-name");
    await ui.fill("custom-name", " <b>My player</b> ");
    await ui.fill("custom-app-id", " com.owner.player ");
    await ui.click("Save custom app");
    expect(ui.root.querySelector("b") === null).toBe(true);
    await ui.click("Pin <b>My player</b>");
    expect(ui.root.querySelector('[aria-label="Preview <b>My player</b>"]')?.textContent).toBe(
      "<b>My player</b>",
    );
    await ui.click("Preview <b>My player</b>");
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 10));
    });
    expect(ui.root.textContent).toContain("Simulated launch; no app was launched.");
    const raw = ui.browser.localStorage.getItem("homescreen.launcher.favorites");
    await ui.close();
    const restored = await setup(raw ?? "");
    try {
      expect(restored.root.querySelector('[aria-label="Pinned apps"] h3')?.textContent).toBe(
        "<b>My player</b>",
      );
      await restored.click("Unpin <b>My player</b>");
      expect(document.activeElement?.id).toBe("add-apps");
      await act(async () => restored.root.querySelector<HTMLButtonElement>("#add-apps")?.click());
      expect(restored.root.querySelector('[aria-label="Pin <b>My player</b>"]') !== null).toBe(
        true,
      );
      await restored.click("Pin <b>My player</b>");
    } finally {
      await restored.close();
    }
  } finally {
    await ui.close();
  }
});

test("a changed custom target gets a new check and launch failures preserve the current tile", async () => {
  const launched: string[] = [];
  const adapter: TvAdapter = {
    kind: "native",
    scope: "changed-custom-target",
    async check(input) {
      const { appId } = input;
      if (appId === "owner.old") return "missing";
      throw new Error("Check unavailable");
    },
    async launch(input) {
      const { appId } = input;
      launched.push(appId);
      throw new Error("App is locked");
    },
  };
  const ui = await setup(undefined, adapter);
  try {
    await ui.click("Add custom app");
    await ui.fill("custom-name", "Player");
    await ui.fill("custom-app-id", "owner.old");
    await ui.click("Save custom app");
    await ui.click("Pin Player");
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 10));
    });
    expect(ui.root.querySelector<HTMLButtonElement>('[aria-label="Open Player"]')?.disabled).toBe(
      true,
    );
    await ui.click("Edit Player");
    await ui.fill("custom-app-id", "owner.new");
    await ui.click("Save custom app");
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 10));
    });
    const tile = ui.root.querySelector<HTMLButtonElement>('[aria-label="Open Player"]');
    expect(tile?.disabled).toBe(false);
    await act(async () => tile?.focus());
    await ui.click("Open Player");
    expect(launched).toEqual(["owner.new"]);
    expect(document.activeElement === tile).toBe(true);
    expect(ui.root.textContent).toContain("App is locked");
    expect(ui.root.querySelector('[aria-label="Pinned apps"] h3')?.textContent).toBe("Player");
  } finally {
    await ui.close();
  }
});

test("custom checks use the adapter without launching and changed IDs cannot inherit late results", async () => {
  const checks: string[] = [];
  const signals: AbortSignal[] = [];
  let finish: (value: "installed" | "missing") => void = () => {};
  let launches = 0;
  const adapter: TvAdapter = {
    kind: "native",
    scope: "custom-check",
    async check(input) {
      const { appId, signal } = input;
      checks.push(appId);
      signals.push(signal);
      if (appId === "old.target")
        return new Promise((resolve) => {
          finish = resolve;
        });
      throw new Error("Permission denied");
    },
    async launch() {
      launches += 1;
    },
  };
  const ui = await setup(undefined, adapter);
  try {
    await ui.click("Add custom app");
    await ui.fill("custom-name", "My app");
    await ui.fill("custom-app-id", "old.target");
    await ui.click("Check installation");
    expect(ui.root.textContent).toContain("Checking installation");
    await ui.fill("custom-app-id", "new.target");
    expect(signals[checks.indexOf("old.target")]?.aborted).toBe(true);
    await act(async () => finish("missing"));
    expect(ui.root.querySelector('[aria-label="Custom installation status"]')?.textContent).toBe(
      "Installation not checked.",
    );
    await ui.click("Check installation");
    expect(ui.root.textContent).toContain("Installation unknown. Permission denied");
    expect(checks.filter((id) => id.endsWith(".target"))).toEqual(["old.target", "new.target"]);
    expect(launches).toBe(0);
    await ui.click("Save custom app");
    await ui.click("Pin My app");
    await ui.click("Open My app");
    expect(launches).toBe(1);
    expect(ui.root.textContent).toContain("launch requested");
  } finally {
    await ui.close();
  }
});

test("editing retains favorite position and deletion is confirmed with useful focus", async () => {
  const ui = await setup('{"version":1,"favorites":[{"name":"Netflix","appId":"netflix"}]}');
  try {
    expect(ui.root.querySelector('[aria-label="Edit Netflix"]') === null).toBe(true);
    await ui.click("Add custom app");
    await ui.fill("custom-name", "Player");
    await ui.fill("custom-app-id", "owner.first");
    await ui.click("Save custom app");
    await ui.click("Pin Player");
    await ui.click("Pin Spotify");
    await ui.click("Edit Player");
    await ui.fill("custom-name", "Renamed");
    await ui.fill("custom-app-id", "owner.second");
    await ui.click("Save custom app");
    expect(
      [...ui.root.querySelectorAll('[aria-label="Pinned apps"] h3')].map(
        (node) => node.textContent,
      ),
    ).toEqual(["Netflix", "Renamed", "Spotify"]);
    expect(ui.root.querySelector('[aria-label="Preview Player"]') === null).toBe(true);
    expect(document.activeElement?.getAttribute("aria-label")).toBe("Unpin Renamed");
    await ui.click("Delete Renamed");
    expect(document.activeElement?.textContent?.trim()).toBe("Keep app");
    await ui.click("Keep app");
    expect(document.activeElement?.getAttribute("aria-label")).toBe("Delete Renamed");
    expect(ui.root.querySelector('[aria-label="Preview Renamed"]') !== null).toBe(true);
    await ui.click("Delete Renamed");
    await ui.click("Confirm delete");
    expect(ui.root.querySelector('[aria-label="Preview Renamed"]') === null).toBe(true);
    expect(ui.root.querySelector('[aria-label="Edit Renamed"]') === null).toBe(true);
    expect(document.activeElement?.textContent?.trim()).toBe("Add custom app");
    await ui.click("Add custom app");
    await ui.fill("custom-name", "Restored");
    await ui.fill("custom-app-id", "owner.second");
    await ui.click("Save custom app");
    await ui.click("Pin Restored");
  } finally {
    await ui.close();
  }
});

test("confirming a stale custom deletion reports the failure and leaves the pin available to unpin", async () => {
  const ui = await setup(
    '{"version":2,"favorites":[{"name":"Player","appId":"owner.player"}],"customApps":[{"name":"Player","appId":"owner.player"}]}',
  );
  const external = '{"version":1,"favorites":[{"name":"Player","appId":"owner.player"}]}';
  try {
    await ui.click("Delete Player");
    await act(async () => ui.updateSavedApps(external));
    await ui.click("Confirm delete");
    expect(ui.root.querySelector('[aria-label="Delete Player?"]') === null).toBe(true);
    expect(ui.root.textContent).not.toContain("Custom app and its favorite deleted.");
    expect(ui.root.querySelector('[role="alert"]')?.textContent).toBe(
      "This custom app was already removed. No pins were changed.",
    );
    expect(ui.browser.localStorage.getItem("homescreen.launcher.favorites")).toBe(external);
    expect(document.activeElement?.getAttribute("aria-label")).toBe("Unpin Player");
    await ui.click("Unpin Player");
    expect(ui.root.textContent).toContain("Player unpinned.");
  } finally {
    await ui.close();
  }
});

test("an unpin from a stale view does not claim to remove an externally unpinned app", async () => {
  const ui = await setup('{"version":1,"favorites":[{"name":"Player","appId":"owner.player"}]}');
  const external = '{"version":1,"favorites":[]}';
  try {
    const unpin = ui.root.querySelector<HTMLButtonElement>('[aria-label="Unpin Player"]');
    if (!unpin) throw new Error("Missing Unpin Player button");
    await act(async () => {
      unpin.focus();
      ui.updateSavedApps(external);
      unpin.click();
    });
    expect(ui.root.textContent).not.toContain("Player unpinned.");
    expect(ui.root.querySelector('[role="alert"]')?.textContent).toBe(
      "That app is no longer pinned.",
    );
    expect(document.activeElement?.id).toBe("add-apps");
    expect(ui.browser.localStorage.getItem("homescreen.launcher.favorites")).toBe(external);
  } finally {
    await ui.close();
  }
});

test("failed custom writes stay usable and retry on an explicit edit without overwriting corrupt reads", async () => {
  const ui = await setup("{corrupt");
  const storage = ui.browser.localStorage;
  let denied = true;
  Object.defineProperty(ui.browser, "localStorage", {
    get() {
      if (denied) throw new Error("quota");
      return storage;
    },
  });
  try {
    expect(storage.getItem("homescreen.launcher.favorites")).toBe("{corrupt");
    expect(ui.root.textContent).toContain("could not be read");
    await ui.click("Add custom app");
    await ui.fill("custom-name", "Offline player");
    await ui.fill("custom-app-id", "owner.offline");
    await ui.click("Save custom app");
    expect(ui.root.textContent).toContain("Changes are not saved");
    expect(storage.getItem("homescreen.launcher.favorites")).toBe("{corrupt");
    await ui.click("Pin Offline player");
    denied = false;
    await ui.click("Edit Offline player");
    await ui.fill("custom-name", "Saved player");
    await ui.click("Save custom app");
    expect(ui.root.textContent?.includes("Changes are not saved")).toBe(false);
    expect(storage.getItem("homescreen.launcher.favorites")).toBe(
      '{"version":2,"favorites":[{"name":"Saved player","appId":"owner.offline"}],"customApps":[{"name":"Saved player","appId":"owner.offline"}]}',
    );
  } finally {
    await ui.close();
  }
});

test("custom definitions do not bypass full favorites or duplicate saved targets", async () => {
  const favorites = Array.from({ length: 32 }, (_, index) => ({
    name: `Saved ${index}`,
    appId: `saved.${index}`,
  }));
  const ui = await setup(JSON.stringify({ version: 1, favorites }));
  try {
    await ui.click("Add custom app");
    await ui.fill("custom-name", "Duplicate");
    await ui.fill("custom-app-id", "saved.0");
    await ui.click("Save custom app");
    expect(ui.root.textContent).toContain("That App ID already belongs to an app.");
    await ui.fill("custom-name", "Extra");
    await ui.fill("custom-app-id", "owner.extra");
    await ui.click("Save custom app");
    await ui.click("Pin Extra");
    expect(ui.root.textContent).toContain("You can pin at most 32 apps.");
    await ui.click("Add custom app");
    await ui.fill("custom-name", "Another");
    await ui.fill("custom-app-id", "owner.extra");
    await ui.click("Save custom app");
    expect(ui.root.textContent).toContain("That App ID already belongs to an app.");
    await ui.click("Cancel");
    await ui.click("Unpin Saved 0");
    await ui.click("Pin Extra");
    expect(ui.root.querySelector('[aria-label="Preview Extra"]') !== null).toBe(true);
  } finally {
    await ui.close();
  }
});

test("custom errors identify invalid fields and duplicate targets without changing saved data", async () => {
  const ui = await setup();
  const original = ui.browser.localStorage.getItem("homescreen.launcher.favorites");
  try {
    await ui.click("Add custom app");
    await ui.click("Save custom app");
    expect(ui.root.querySelector("#custom-name")?.getAttribute("aria-invalid")).toBe("true");
    expect(ui.root.querySelector("#custom-app-id")?.getAttribute("aria-invalid")).toBe("true");
    expect(document.activeElement?.id).toBe("custom-name");
    expect(ui.root.textContent).toContain("Display name must be 1-80 characters.");
    await ui.fill("custom-name", "A".repeat(81));
    await ui.fill("custom-app-id", "bad id");
    await ui.click("Save custom app");
    expect(ui.root.querySelector("#custom-app-id")?.getAttribute("aria-invalid")).toBe("true");
    await ui.fill("custom-name", "My player");
    for (const id of ["", "a".repeat(257), "bad\u0000id", "bad\tid"]) {
      await ui.fill("custom-app-id", id);
      expect(
        ui.root.querySelector<HTMLButtonElement>('[data-nav-id="check-custom-app"]')?.disabled,
      ).toBe(true);
      await ui.click("Save custom app");
      expect(document.activeElement?.id).toBe("custom-app-id");
      expect(ui.root.textContent).toContain(
        "App ID must be 1-256 characters without whitespace or controls.",
      );
    }
    for (const id of ["netflix", "com.hbo.hbomax", "com.tbsniller.smarttwitchwebostv"]) {
      await ui.fill("custom-app-id", id);
      await ui.click("Save custom app");
      expect(ui.root.textContent).toContain("That App ID already belongs to an app.");
      expect(document.activeElement?.id).toBe("custom-app-id");
      expect(document.activeElement?.getAttribute("aria-describedby")).toContain(
        "custom-save-error",
      );
    }
    expect(ui.browser.localStorage.getItem("homescreen.launcher.favorites")).toBe(original);
    await ui.click("Cancel");
    expect(document.activeElement?.textContent?.trim()).toBe("Add custom app");
  } finally {
    await ui.close();
  }
});

test("a duplicate target stays correctable and returns to D-pad actions after correction", async () => {
  const ui = await setup();
  try {
    await ui.click("Add custom app");
    await ui.fill("custom-name", "Player");
    await ui.fill("custom-app-id", "netflix");
    await ui.click("Save custom app");
    expect(document.activeElement?.id).toBe("custom-app-id");
    expect(document.activeElement?.getAttribute("aria-invalid")).toBe("true");
    await ui.fill("custom-app-id", "owner.corrected");
    expect(ui.root.querySelector("#custom-save-error")?.textContent).toBe("");
    expect(document.activeElement?.getAttribute("aria-invalid")).toBe("false");
    await act(async () => {
      document.activeElement?.dispatchEvent(
        new KeyboardEvent("keydown", {
          key: "Enter",
          bubbles: true,
          cancelable: true,
        }),
      );
    });
    expect(document.activeElement?.getAttribute("data-nav-id")).toBe("check-custom-app");
    await act(async () => {
      document.activeElement?.dispatchEvent(
        new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true }),
      );
    });
    expect(document.activeElement?.getAttribute("data-nav-id")).toBe("save-custom-app");
    await ui.click("Save custom app");
    expect(ui.root.querySelector('[aria-label="Pin Player"]') !== null).toBe(true);
  } finally {
    await ui.close();
  }
});

test("custom persistence retains a supported variant choice and its favorite position", async () => {
  const ui = await setup(
    '{"version":1,"favorites":[{"name":"My Twitch","appId":"twitch.adamffdev.v1"}]}',
  );
  try {
    await ui.click("Add custom app");
    await ui.fill("custom-name", "Player");
    await ui.fill("custom-app-id", "owner.player");
    await ui.click("Save custom app");
    await ui.click("Pin Player");
    await ui.click("Launch options for My Twitch");
    await ui.click("Use com.tbsniller.smarttwitchwebostv for My Twitch");
    const saved = ui.browser.localStorage.getItem("homescreen.launcher.favorites");
    expect(saved).toBe(
      '{"version":2,"favorites":[{"name":"My Twitch","appId":"com.tbsniller.smarttwitchwebostv"},{"name":"Player","appId":"owner.player"}],"customApps":[{"name":"Player","appId":"owner.player"}]}',
    );
    expect(ui.root.querySelector('[aria-label="Pin Twitch"]') === null).toBe(true);
    await ui.click("Edit Player");
    await ui.fill("custom-name", "Renamed player");
    await ui.click("Save custom app");
    expect(ui.browser.localStorage.getItem("homescreen.launcher.favorites")).toContain(
      '"name":"My Twitch","appId":"com.tbsniller.smarttwitchwebostv"',
    );
  } finally {
    await ui.close();
  }
});

test("maximum valid custom fields save even when an installation check confirms absence", async () => {
  let launches = 0;
  const adapter: TvAdapter = {
    kind: "native",
    scope: "missing-custom",
    async check() {
      return "missing";
    },
    async launch() {
      launches += 1;
    },
  };
  const ui = await setup(undefined, adapter);
  try {
    await ui.click("Add custom app");
    await ui.fill("custom-name", "N".repeat(80));
    await ui.fill("custom-app-id", "i".repeat(256));
    await ui.click("Check installation");
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 10));
    });
    expect(ui.root.querySelector('[aria-label="Custom installation status"]')?.textContent).toBe(
      "Not installed. You can still save.",
    );
    await ui.click("Save custom app");
    await ui.click(`Pin ${"N".repeat(80)}`);
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 10));
    });
    expect(
      ui.root.querySelector<HTMLButtonElement>('[aria-label="Your Apps"] button')?.disabled,
    ).toBe(true);
    expect(launches).toBe(0);
  } finally {
    await ui.close();
  }
});

test("malformed custom preferences are not mistaken for a fresh setup or overwritten", async () => {
  for (const customApps of [
    [{ name: "Bad", appId: "bad id" }],
    [
      { name: "A", appId: "owner.a" },
      { name: "B", appId: "owner.a" },
    ],
    [{ name: "Built-in", appId: "com.hbo.hbomax" }],
    Array.from({ length: 129 }, (_, index) => ({ name: "Custom", appId: `owner.${index}` })),
  ]) {
    const raw = JSON.stringify({ version: 2, favorites: [], customApps });
    const ui = await setup(raw);
    try {
      expect(ui.root.textContent).toContain("could not be read");
      expect(ui.root.querySelectorAll('[aria-label="Your Apps"] button').length).toBe(0);
      expect(ui.browser.localStorage.getItem("homescreen.launcher.favorites")).toBe(raw);
    } finally {
      await ui.close();
    }
  }
});

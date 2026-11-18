import { expect, test } from "bun:test";
import { Window } from "happy-dom";
import { render } from "preact";
import { act } from "preact/test-utils";
import { Favorites } from "./favorites";

async function editor(run: (root: HTMLDivElement, browser: Window) => Promise<void>) {
  const browser = new Window({ url: "https://desktop.invalid" });
  Object.assign(globalThis, { document: browser.document, window: browser });
  const root = document.createElement("div");
  document.body.append(root);
  try {
    await act(() => render(<Favorites />, root));
    await run(root, browser);
  } finally {
    await act(() => render(null, root));
    await browser.happyDOM.close();
  }
}

async function add(root: HTMLElement, browser: Window, name: string, appId: string) {
  await act(() => {
    for (const [id, value] of [
      ["favorite-name", name],
      ["favorite-app-id", appId],
    ]) {
      const input = root.querySelector<HTMLInputElement>(`#${id}`);
      expect(input !== null).toBe(true);
      if (!input || value === undefined) throw new Error("Missing input");
      input.value = value;
      input.dispatchEvent(new window.Event("input", { bubbles: true }));
    }
  });
  await act(() => root.querySelector<HTMLButtonElement>('button[type="submit"]')?.click());
}

test("the empty editor labels bounded inputs and exposes no validation error", async () => {
  await editor(async (root) => {
    expect(root.querySelector("#favorites-heading")?.textContent).toBe("Favorites");
    expect(root.textContent).toContain("No favorites yet");
    expect(root.querySelector('label[for="favorite-name"]')?.textContent).toBe("Display name");
    expect(root.querySelector('label[for="favorite-app-id"]')?.textContent).toBe("App ID");
    expect(root.querySelector<HTMLInputElement>("#favorite-name")?.value).toBe("");
    expect(root.querySelector<HTMLInputElement>("#favorite-app-id")?.value).toBe("");
    expect(root.querySelector("#favorite-name")?.getAttribute("maxlength")).toBe("80");
    expect(root.querySelector("#favorite-app-id")?.getAttribute("maxlength")).toBe("256");
    expect(root.querySelector("form")?.getAttribute("aria-describedby")).toBeNull();
  });
});

test("demo favorites require an explicit edit, share the local store and restore input focus", async () => {
  await editor(async (root, browser) => {
    expect(browser.localStorage.length).toBe(0);
    await act(() =>
      root.querySelector<HTMLButtonElement>('[data-nav-id="demo-favorites"]')?.click(),
    );
    expect(root.querySelectorAll("li")).toHaveLength(6);
    expect(root.querySelector("li h3")?.textContent).toBe("Netflix");
    expect(browser.localStorage.getItem("homescreen.launcher.favorites")).toContain("demo.netflix");
    expect(document.activeElement?.id).toBe("favorite-name");
    expect(root.querySelector('[data-nav-id="demo-favorites"]')).toBeNull();
  });
});

test("validation is accessible and leaves the list and submitted draft intact", async () => {
  await editor(async (root, browser) => {
    await add(root, browser, "Alpha", "a");
    expect(root.textContent?.includes("No favorites yet")).toBe(false);
    expect(root.querySelector<HTMLInputElement>("#favorite-name")?.value).toBe("");
    expect(root.querySelector<HTMLInputElement>("#favorite-app-id")?.value).toBe("");
    expect(
      root.querySelector<HTMLButtonElement>('[aria-label="Launch Alpha (unavailable)"]')?.disabled,
    ).toBe(true);
    expect(root.textContent).toContain("Installation is not checked");
    await add(root, browser, "Other", " a ");
    expect(root.querySelector('[role="alert"]')?.textContent ?? "").toContain("already");
    expect(root.querySelectorAll("li")).toHaveLength(1);
    expect(root.querySelector<HTMLInputElement>("#favorite-name")?.value).toBe("Other");
    expect(root.querySelector("form")?.getAttribute("aria-describedby")).toBe("favorite-error");
    await add(root, browser, " ", "bad");
    expect(root.querySelector('[role="alert"]')?.textContent ?? "").toContain("Display name");
    await add(root, browser, "Beta", "b");
    expect(root.querySelector('[role="alert"]')).toBeNull();
    expect(root.querySelectorAll("li")).toHaveLength(2);
  });
});

test("move and remove restore concrete focus to surviving controls and finally the first input", async () => {
  await editor(async (root, browser) => {
    for (const name of ["Alpha", "Beta", "Gamma"]) await add(root, browser, name, name);
    async function click(label: string) {
      const button = Array.from(root.querySelectorAll("button")).find(
        (item) => item.getAttribute("aria-label") === label,
      );
      expect(button !== undefined).toBe(true);
      if (!button) throw new Error(`Missing ${label}`);
      await act(() => {
        button.focus();
        button.click();
      });
    }
    expect(
      root.querySelector<HTMLButtonElement>('[aria-label="Move Alpha earlier"]')?.disabled,
    ).toBe(true);
    expect(root.querySelector<HTMLButtonElement>('[aria-label="Move Gamma later"]')?.disabled).toBe(
      true,
    );
    await click("Move Beta earlier");
    expect(Array.from(root.querySelectorAll("li h3"), (item) => item.textContent)).toEqual([
      "Beta",
      "Alpha",
      "Gamma",
    ]);
    expect(document.activeElement?.getAttribute("aria-label")).toBe("Move Beta later");
    await click("Move Beta later");
    expect(document.activeElement?.getAttribute("aria-label")).toBe("Move Beta later");
    await click("Move Beta later");
    expect(document.activeElement?.getAttribute("aria-label")).toBe("Move Beta earlier");
    await click("Move Beta earlier");
    expect(document.activeElement?.getAttribute("aria-label")).toBe("Move Beta earlier");
    await click("Move Beta later");
    await click("Remove Alpha");
    expect(document.activeElement?.getAttribute("aria-label")).toBe("Remove Gamma");
    await click("Remove Beta");
    expect(document.activeElement?.getAttribute("aria-label")).toBe("Remove Gamma");
    await click("Remove Gamma");
    expect(document.activeElement?.id).toBe("favorite-name");
    expect(root.textContent).toContain("No favorites yet");
  });
});

test("failed storage stays editable with a live unsaved explanation through route-like remount", async () => {
  await editor(async (root, browser) => {
    Object.defineProperty(browser, "localStorage", {
      get() {
        throw new Error("denied");
      },
    });
    await add(root, browser, "Alpha", "a");
    expect(root.querySelector("output")?.textContent ?? "").toContain("not saved");
    await act(() => render(null, root));
    await act(() => render(<Favorites />, root));
    expect(root.querySelector("li h3")?.textContent).toBe("Alpha");
    expect(root.querySelector("output")?.textContent ?? "").toContain("not saved");
    await add(root, browser, "Beta", "b");
    expect(root.querySelectorAll("li")).toHaveLength(2);
  });
});

test("external removal restores the next Remove, previous Remove, then first input without stealing other focus", async () => {
  await editor(async (root, browser) => {
    for (const name of ["Alpha", "Beta", "Gamma"]) await add(root, browser, name, name);
    async function remove(appId: string) {
      const key = "homescreen.launcher.favorites";
      const names = [...root.querySelectorAll("li p")]
        .map((node) => node.textContent)
        .filter((name) => name !== appId);
      await act(() => {
        browser.localStorage.setItem(
          key,
          JSON.stringify({ version: 1, favorites: names.map((name) => ({ name, appId: name })) }),
        );
        browser.dispatchEvent(
          new browser.StorageEvent("storage", { key, storageArea: browser.localStorage }),
        );
      });
    }
    root.querySelector<HTMLButtonElement>('[aria-label="Remove Beta"]')?.focus();
    await remove("Beta");
    expect(document.activeElement?.getAttribute("aria-label")).toBe("Remove Gamma");
    await remove("Gamma");
    expect(document.activeElement?.getAttribute("aria-label")).toBe("Remove Alpha");
    await remove("Alpha");
    expect(document.activeElement?.id).toBe("favorite-name");
    await add(root, browser, "Other", "other");
    root.querySelector<HTMLInputElement>("#favorite-app-id")?.focus();
    await remove("other");
    expect(document.activeElement?.id).toBe("favorite-app-id");
  });
});

test("favorite navigation identities use the exact app ID and action across reorder", async () => {
  await editor(async (root, browser) => {
    const appId = 'app.[a]"#b:c\\d';
    await add(root, browser, "Same", appId);
    await add(root, browser, "Same", "other");
    function markers() {
      const buttons = [...root.querySelectorAll<HTMLButtonElement>("li button")].filter(
        (button) => button.dataset.navItem === appId,
      );
      expect(buttons.map((button) => button.dataset.navId)).toEqual(
        ["launch", "earlier", "later", "remove"].map((action) => JSON.stringify([appId, action])),
      );
      expect(buttons.map((button) => button.dataset.navRow)).toEqual(
        Array.from({ length: 4 }, () => JSON.stringify(["favorite", appId])),
      );
      expect(buttons.map((button) => button.dataset.navAction)).toEqual([
        "launch",
        "earlier",
        "later",
        "remove",
      ]);
      return buttons;
    }
    const controls = markers();
    await act(() => controls[2]?.click());
    markers();
    expect(document.activeElement?.getAttribute("data-nav-id")).toBe(
      JSON.stringify([appId, "earlier"]),
    );
    expect(root.querySelector("#favorite-name")?.getAttribute("data-nav-fallback")).toBe("content");
    expect(root.querySelector("#favorite-name")?.getAttribute("data-nav-row")).toBe(
      "favorite-name",
    );
    expect(root.querySelector("#favorite-app-id")?.getAttribute("data-nav-row")).toBe(
      "favorite-app-id",
    );
    expect(root.querySelector('button[type="submit"]')?.getAttribute("data-nav-row")).toBe(
      "favorite-add",
    );
  });
});

test("external deletion chooses the nearest previous survivor among multiple earlier favorites", async () => {
  await editor(async (root, browser) => {
    for (const name of ["Alpha", "Beta", "Gamma"]) await add(root, browser, name, name);
    root.querySelector<HTMLButtonElement>('[aria-label="Remove Gamma"]')?.focus();
    await act(() => {
      const key = "homescreen.launcher.favorites";
      browser.localStorage.setItem(
        key,
        JSON.stringify({
          version: 1,
          favorites: ["Alpha", "Beta"].map((name) => ({ name, appId: name })),
        }),
      );
      browser.dispatchEvent(
        new browser.StorageEvent("storage", { key, storageArea: browser.localStorage }),
      );
    });
    expect(document.activeElement?.getAttribute("aria-label")).toBe("Remove Beta");
  });
});

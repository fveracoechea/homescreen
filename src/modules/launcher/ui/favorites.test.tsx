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

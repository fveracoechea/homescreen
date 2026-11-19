import { expect, test } from "bun:test";
import { Window } from "happy-dom";
import { render } from "preact";
import { act } from "preact/test-utils";
import { Launcher } from "./main";

test("the finished picker preserves configured text and pins a preview without launching", async () => {
  const browser = new Window({ url: "https://desktop.invalid" });
  Object.assign(globalThis, { document: browser.document, window: browser });
  browser.localStorage.setItem(
    "homescreen.launcher.favorites",
    JSON.stringify({ version: 1, favorites: [{ name: "<b>My app</b>", appId: "configured.app" }] }),
  );
  const root = document.createElement("div");
  document.body.append(root);
  let launches = 0;
  browser.addEventListener("homescreen:launch", () => {
    launches += 1;
  });
  try {
    await act(() => render(<Launcher.UI.Favorites />, root));
    expect(root.querySelector('label[for="app-search"]')?.textContent).toBe(
      "Search available apps",
    );
    expect(root.querySelector('[aria-label="Pinned apps"] li h3')?.textContent).toBe(
      "<b>My app</b>",
    );
    expect(root.querySelector("li b")).toBeNull();
    await act(() => root.querySelector<HTMLButtonElement>('[aria-label="Pin Netflix"]')?.click());
    expect(
      [...root.querySelectorAll('[aria-label="Pinned apps"] li h3')].map(
        (item) => item.textContent,
      ),
    ).toEqual(["<b>My app</b>", "Netflix"]);
    expect(root.textContent).toContain("Installation not checked");
    expect(root.textContent).toContain("Not read from your TV");
    expect(launches).toBe(0);
  } finally {
    await act(() => render(null, root));
    await browser.happyDOM.close();
  }
});

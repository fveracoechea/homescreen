import { expect, test } from "bun:test";
import { Window } from "happy-dom";
import { render } from "preact";
import { act } from "preact/test-utils";
import { Apps } from "./apps";

test("a saved empty selection never resurrects demo favorites on Home", async () => {
  const browser = new Window({ url: "https://desktop.invalid" });
  Object.assign(globalThis, { document: browser.document, window: browser });
  browser.localStorage.setItem("homescreen.launcher.favorites", '{"version":1,"favorites":[]}');
  const root = document.createElement("div");
  document.body.append(root);
  try {
    await act(() => render(<Apps />, root));
    expect(root.querySelectorAll("li").length).toBe(0);
    expect(root.textContent).toContain("No pinned apps");
    expect(root.textContent).not.toContain("Demo favorites");
  } finally {
    await act(() => render(null, root));
    await browser.happyDOM.close();
  }
});

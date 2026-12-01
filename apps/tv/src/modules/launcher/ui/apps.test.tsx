import "../../../testing/dom";
import { expect, test } from "bun:test";
import { Window } from "happy-dom";
import { createRoot } from "react-dom/client";
import { act } from "react";
import { Apps } from "./apps";

test("a saved empty selection never resurrects demo favorites on Home", async () => {
  const browser = new Window({ url: "https://desktop.invalid" });
  Object.assign(globalThis, { document: browser.document, window: browser });
  browser.localStorage.setItem("homescreen.launcher.favorites", '{"version":1,"favorites":[]}');
  const root = document.createElement("div");
  const rootView = createRoot(root);
  document.body.append(root);
  try {
    await act(async () => rootView.render(<Apps />));
    expect(root.querySelectorAll("li").length).toBe(0);
    expect(root.textContent).toContain("No pinned apps");
    expect(root.textContent).not.toContain("Demo favorites");
  } finally {
    await act(async () => rootView.unmount());
    await browser.happyDOM.close();
  }
});

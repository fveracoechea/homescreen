import "../../../testing/dom";
import { expect, test } from "bun:test";
import { Window } from "happy-dom";
import { createRoot } from "react-dom/client";
import { act } from "react";
import { Favorites } from "./favorites";

test("local movie favorites can be toggled and rated independently", async () => {
  const browser = new Window();
  Object.assign(globalThis, { window: browser, document: browser.document });
  const root = document.createElement("div");
  const rootView = createRoot(root);
  document.body.append(root);
  try {
    await act(async () => rootView.render(<Favorites />));
    const button = root.querySelector<HTMLButtonElement>("button");
    expect(button?.getAttribute("aria-pressed")).toBe("true");
    await act(async () => button?.click());
    expect(button?.getAttribute("aria-pressed")).toBe("false");
    expect(button?.textContent).toBe("Favorite Dune: Part Two");
    const rating = root.querySelector<HTMLSelectElement>("select");
    if (!rating) throw new Error("Missing rating");
    await act(async () => {
      rating.value = "8";
      rating.dispatchEvent(new window.Event("change", { bubbles: true }));
    });
    expect(rating.value).toBe("8");
    await act(async () => button?.click());
    expect(button?.getAttribute("aria-pressed")).toBe("true");
    expect(rating.value).toBe("8");
    expect(root.querySelectorAll("select")[1]?.value).toBe("");
  } finally {
    act(() => rootView.unmount());
    await browser.happyDOM.close();
  }
});

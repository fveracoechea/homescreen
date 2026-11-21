import { expect, test } from "bun:test";
import { Window } from "happy-dom";
import { render } from "preact";
import { act } from "preact/test-utils";
import { Favorites } from "./favorites";

test("local movie favorites can be toggled and rated independently", async () => {
  const browser = new Window();
  Object.assign(globalThis, { window: browser, document: browser.document });
  const root = document.createElement("div");
  document.body.append(root);
  try {
    await act(() => render(<Favorites />, root));
    const button = root.querySelector<HTMLButtonElement>("button");
    expect(button?.getAttribute("aria-pressed")).toBe("true");
    await act(() => button?.click());
    expect(button?.getAttribute("aria-pressed")).toBe("false");
    expect(button?.textContent).toBe("Favorite Dune: Part Two");
    const rating = root.querySelector<HTMLSelectElement>("select");
    if (!rating) throw new Error("Missing rating");
    await act(() => {
      rating.value = "8";
      rating.dispatchEvent(new window.Event("change", { bubbles: true }));
    });
    expect(rating.value).toBe("8");
    await act(() => button?.click());
    expect(button?.getAttribute("aria-pressed")).toBe("true");
    expect(rating.value).toBe("8");
    expect(root.querySelectorAll("select")[1]?.value).toBe("");
  } finally {
    render(null, root);
    await browser.happyDOM.close();
  }
});

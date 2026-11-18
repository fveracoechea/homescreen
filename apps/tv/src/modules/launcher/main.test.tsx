import { expect, test } from "bun:test";
import { Window } from "happy-dom";
import { render } from "preact";
import { act } from "preact/test-utils";
import { Launcher } from "./main";

test("the finished favorites editor starts empty and appends configured text without launching", async () => {
  const browser = new Window({ url: "https://desktop.invalid" });
  Object.assign(globalThis, { document: browser.document, window: browser });
  const root = document.createElement("div");
  document.body.append(root);
  try {
    expect(Launcher).toHaveProperty("UI.Favorites");
    await act(() => render(<Launcher.UI.Favorites />, root));
    expect(root.textContent).toContain("No favorites yet");
    expect(root.querySelector('label[for="favorite-name"]')?.textContent).toBe("Display name");
    expect(root.querySelector('label[for="favorite-app-id"]')?.textContent).toBe("App ID");
    await act(() => {
      for (const [id, value] of [
        ["favorite-name", " <b>My app</b> "],
        ["favorite-app-id", " configured.app "],
      ]) {
        const input = root.querySelector<HTMLInputElement>(`#${id}`);
        if (!input || value === undefined) throw new Error("Missing form field");
        input.value = value;
        input.dispatchEvent(new window.Event("input", { bubbles: true }));
      }
    });
    await act(() => root.querySelector<HTMLButtonElement>('button[type="submit"]')?.click());
    expect(root.querySelector("li h3")?.textContent).toBe("<b>My app</b>");
    expect(root.querySelector("li b")).toBeNull();
    expect(root.querySelector<HTMLInputElement>("#favorite-name")?.value).toBe("");
    expect(root.querySelector<HTMLInputElement>("#favorite-app-id")?.value).toBe("");
    expect(
      root.querySelector<HTMLButtonElement>(
        'button[aria-label="Launch <b>My app</b> (unavailable)"]',
      )?.disabled,
    ).toBe(true);
    expect(root.textContent).toContain("Installation is not checked");
  } finally {
    await act(() => render(null, root));
    await browser.happyDOM.close();
  }
});

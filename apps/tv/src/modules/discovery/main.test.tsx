import { expect, test } from "bun:test";
import { Window } from "happy-dom";
import { render } from "preact";
import { act } from "preact/test-utils";
import { FileLocationProvider } from "../../lib/file-location";
import { Discovery } from "./main";

test("discovery starts finished offline, contains no setup form and explores real film snapshots", async () => {
  const browser = new Window({ url: "http://localhost/" });
  Object.assign(globalThis, { window: browser, document: browser.document });
  const root = document.createElement("div");
  document.body.append(root);
  try {
    await act(() =>
      render(
        <FileLocationProvider>
          <Discovery.UI.Home />
        </FileLocationProvider>,
        root,
      ),
    );
    expect(root.querySelector("h1")?.textContent).toBe("Dune: Part Two");
    expect(root.querySelectorAll("input, form")).toHaveLength(0);
    expect(root.querySelectorAll('[data-nav-row="films"]')).toHaveLength(6);
    expect(root.querySelectorAll('[data-nav-row="app-tiles"]')).toHaveLength(6);
    expect(
      [...root.querySelectorAll("img")].every((image) =>
        image.src.startsWith("data:image/jpeg;base64,"),
      ),
    ).toBe(true);
    expect(root.textContent).toContain("not live recommendations");
    expect(root.textContent).toContain("not endorsed or certified by TMDB");
    await act(() =>
      root.querySelector<HTMLButtonElement>('[data-nav-id="featured-details"]')?.click(),
    );
    expect(root.querySelector("#film-details")?.textContent).toContain("Playback");
    expect(
      root.querySelector('[data-nav-id="featured-details"]')?.getAttribute("aria-expanded"),
    ).toBe("true");
    await act(() =>
      root.querySelector<HTMLButtonElement>('[aria-label="Explore Arrival"]')?.click(),
    );
    expect(root.querySelector("h1")?.textContent).toBe("Arrival");
    expect(document.activeElement?.getAttribute("data-nav-id")).toBe("featured-details");
    await act(() =>
      root.querySelector<HTMLButtonElement>('[aria-label="Preview Netflix"]')?.click(),
    );
    expect(root.querySelector("output")?.textContent).toContain("no app was launched");
    expect(browser.localStorage.length).toBe(0);
  } finally {
    await act(() => render(null, root));
    await browser.happyDOM.close();
  }
});

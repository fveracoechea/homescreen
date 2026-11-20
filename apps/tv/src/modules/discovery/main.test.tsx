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
          <Discovery.UI.Credits />
        </FileLocationProvider>,
        root,
      ),
    );
    expect(root.querySelector("h1")?.textContent).toBe("Dune: Part Two");
    expect(root.querySelectorAll("input, form")).toHaveLength(0);
    expect(root.querySelectorAll('[data-nav-row="films"]')).toHaveLength(0);
    expect(root.querySelectorAll('[data-nav-row="trending"]')).toHaveLength(6);
    expect(root.textContent).not.toContain("Make a night of it");
    expect(root.querySelectorAll('[data-nav-row="app-tiles"]')).toHaveLength(6);
    expect(
      [...root.querySelectorAll("img")].every((image) =>
        image.src.startsWith("http://localhost/media/"),
      ),
    ).toBe(true);
    expect(root.textContent).toContain("TMDB snapshot");
    expect(root.textContent).toContain("not endorsed or certified by TMDB");
    expect(root.querySelector<HTMLAnchorElement>('[data-nav-id="featured-details"]')?.href).toBe(
      "http://localhost/?route=%2Fmovies%2F693134",
    );
    expect(root.querySelector<HTMLAnchorElement>('[aria-label="Explore The Odyssey"]')?.href).toBe(
      "http://localhost/?route=%2Fmovies%2F1368337",
    );
    expect(root.querySelector("#film-details")).toBeNull();
    await act(() => root.querySelector<HTMLButtonElement>('[data-nav-id="browse-films"]')?.click());
    expect(document.activeElement?.getAttribute("data-nav-id")).toBe("trending-movie-1368337");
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

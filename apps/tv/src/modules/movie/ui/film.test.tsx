import { expect, test } from "bun:test";
import { Window } from "happy-dom";
import { render } from "preact";
import { act } from "preact/test-utils";
import { App } from "../../../App";
import { FileLocationProvider } from "../../../lib/file-location";

async function mount(route = "/") {
  const browser = new Window({
    url: `file:///desktop/index.html?route=${encodeURIComponent(route)}`,
  });
  Object.assign(globalThis, { window: browser, document: browser.document });
  const root = document.createElement("div");
  document.body.append(root);
  await act(() =>
    render(
      <FileLocationProvider>
        <App />
      </FileLocationProvider>,
      root,
    ),
  );
  return {
    browser,
    root,
    async dispose() {
      await act(() => render(null, root));
      await browser.happyDOM.close();
    },
  };
}

test("home film links navigate through preact-iso to full offline details and back", async () => {
  const fixture = await mount();
  const { root } = fixture;
  try {
    const arrival = root.querySelector<HTMLAnchorElement>('[data-nav-id="trending-movie-1368337"]');
    arrival?.focus();
    await act(() => arrival?.click());
    expect(root.querySelector("h1")?.textContent).toBe("The Odyssey");
    expect(root.textContent).toContain("Christopher Nolan");
    expect(root.textContent).toContain("Where to watch");
    expect(root.querySelectorAll('[data-nav-row="cast"]')).toHaveLength(10);
    expect(root.querySelector('[data-nav-row="cast"]')?.tagName).toBe("ARTICLE");
    expect(root.querySelector('[data-nav-row="cast"] button')).toBeNull();
    expect(document.activeElement?.getAttribute("data-nav-id")).toBe("back-to-films");
    expect(window.location.pathname).toBe("/desktop/index.html");
    await act(() =>
      root.querySelector<HTMLAnchorElement>('[data-nav-id="back-to-films"]')?.click(),
    );
    expect(root.querySelector("h1")?.textContent).toBe("Dune: Part Two");
    expect(document.activeElement?.getAttribute("data-nav-id")).toBe("trending-movie-1368337");
    await act(() =>
      root.querySelector<HTMLAnchorElement>('[data-nav-id="featured-details"]')?.click(),
    );
    expect(root.querySelector("#film-title")?.textContent).toBe("Dune: Part Two");
    const trailer = root.querySelector<HTMLAnchorElement>('[data-nav-row="videos"]');
    expect(trailer?.querySelector("img")?.getAttribute("src")).toContain("/media/");
    expect(trailer?.getAttribute("href")).toStartWith("https://www.youtube.com/watch?v=");
    expect(trailer?.closest("ol")?.getAttribute("aria-label")).toBe("Official trailers");
  } finally {
    await fixture.dispose();
  }
});

test("deep links display real regional categories and update the URL without a fetching effect", async () => {
  const fixture = await mount("/movies/693134?region=GB");
  const { root } = fixture;
  try {
    expect(
      root.querySelector('[data-nav-id="watch-region-GB"]')?.getAttribute("aria-pressed"),
    ).toBe("true");
    expect(root.querySelector('[aria-labelledby="watch-flatrate"]')?.textContent).toContain(
      "Netflix",
    );
    expect(root.querySelector('[aria-labelledby="watch-rent"]')?.textContent).toContain(
      "Amazon Video",
    );
    expect(root.querySelector('[data-nav-id="watch-source"]')?.getAttribute("href")).toContain(
      "locale=GB",
    );
    const country = root.querySelector<HTMLButtonElement>('[data-nav-id="watch-region-US"]');
    if (!country) throw new Error("Missing country control");
    country.focus();
    await act(() => country.click());
    expect(root.querySelector('[aria-labelledby="watch-flatrate"]')?.textContent).toContain(
      "HBO Max",
    );
    expect(root.querySelector('[aria-labelledby="watch-flatrate"]')?.textContent).not.toContain(
      "Netflix",
    );
    expect(window.location.search).toContain("region%3DUS");
    expect(document.activeElement === country).toBe(true);
    expect(root.textContent).toContain("Availability by JustWatch via TMDB");
    expect(root.textContent).toContain("not live");
  } finally {
    await fixture.dispose();
  }
});

test("unknown, malformed film and unsupported region links offer a useful return", async () => {
  for (const route of ["/movies/nope", "/movies/123", "/movies/-1", "/movies/693134?region=ZZ"]) {
    const fixture = await mount(route);
    try {
      expect(fixture.root.querySelector("h1")?.textContent).toBe("Film not found");
      expect(fixture.root.querySelector('[data-nav-id="back-to-films"]')?.textContent).toContain(
        "Back to films",
      );
    } finally {
      await fixture.dispose();
    }
  }
});

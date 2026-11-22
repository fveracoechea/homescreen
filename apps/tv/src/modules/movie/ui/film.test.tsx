import { expect, spyOn, test } from "bun:test";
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
  const scroll = spyOn(fixture.browser, "scrollTo");
  try {
    const arrival = root.querySelector<HTMLAnchorElement>('[data-nav-id="trending-movie-1368337"]');
    arrival?.focus();
    await act(() => arrival?.click());
    expect(root.querySelector("h1")?.textContent).toBe("The Odyssey");
    expect(scroll).toHaveBeenCalledWith({ top: 0, left: 0, behavior: "instant" });
    expect(root.textContent).toContain("Christopher Nolan");
    expect(root.textContent).toContain("Where to watch");
    expect(root.querySelectorAll('[data-nav-row="cast"]')).toHaveLength(10);
    expect(root.querySelector('[data-nav-row="cast"]')?.tagName).toBe("ARTICLE");
    expect(root.querySelector('[data-nav-row="cast"] button')).toBeNull();
    expect(document.activeElement?.getAttribute("data-nav-id")).toBe("overview");
    expect(root.querySelector('[data-nav-id="back-to-films"]') === null).toBe(true);
    expect(window.location.pathname).toBe("/desktop/index.html");
    await act(() => root.querySelector<HTMLAnchorElement>('[data-nav-id="overview"]')?.click());
    expect(root.querySelector("h1")?.textContent).toBe("Dune: Part Two");
    expect(document.activeElement?.getAttribute("data-nav-id")).toBe("overview");
    await act(() =>
      root.querySelector<HTMLAnchorElement>('[data-nav-id="featured-details"]')?.click(),
    );
    expect(root.querySelector("#film-title")?.textContent).toBe("Dune: Part Two");
    const trailer = root.querySelector<HTMLAnchorElement>('[data-nav-row="videos"]');
    expect(trailer?.querySelector("img")?.getAttribute("src")).toContain("/media/");
    expect(trailer?.getAttribute("href")).toStartWith("https://www.youtube.com/watch?v=");
    expect(trailer?.closest("ol")?.getAttribute("aria-label")).toBe("Official trailers");
  } finally {
    scroll.mockRestore();
    await fixture.dispose();
  }
});

test("movie deep links show US listings without a country selector or external options footer", async () => {
  const home = "/?trending=week&popular=streaming";
  const fixture = await mount(`/movies/693134?region=GB&returnTo=${encodeURIComponent(home)}`);
  const { root } = fixture;
  try {
    expect(document.activeElement?.getAttribute("data-nav-id")).toBe("overview");
    expect(root.querySelector("nav a")?.getAttribute("href")).toBe(
      `file:///desktop/index.html?route=${encodeURIComponent(home)}`,
    );
    expect(root.querySelector("#watch-heading")?.textContent).toBe("Where to watch");
    expect(root.querySelector('[data-nav-row="watch-region"]')).toBeNull();
    expect(root.querySelector('[aria-labelledby="watch-rent"]')?.textContent).toContain(
      "Amazon Video",
    );
    expect(root.querySelector('[aria-labelledby="watch-flatrate"]')?.textContent).toContain(
      "HBO Max",
    );
    expect(root.querySelector('[aria-labelledby="watch-flatrate"]')?.textContent).not.toContain(
      "Netflix",
    );
    expect(root.querySelector('[data-nav-id="watch-source"]')).toBeNull();
    expect(root.textContent).not.toContain("Check options on TMDB");
    expect(root.textContent).not.toContain("Listings can change");
    expect(root.textContent).not.toContain("Availability by JustWatch via TMDB");
    const sections = [...root.querySelectorAll("main section[aria-labelledby]")].map((section) =>
      section.getAttribute("aria-labelledby"),
    );
    expect(sections).toEqual(["film-title", "videos-heading", "watch-heading", "cast-heading"]);
    const videos = root.querySelector('[aria-labelledby="videos-heading"]');
    const watch = root.querySelector('[aria-labelledby="watch-heading"]');
    expect(videos?.parentElement === watch?.parentElement).toBe(true);
  } finally {
    await fixture.dispose();
  }
});

test("unknown and malformed film links offer a useful return", async () => {
  for (const route of ["/movies/nope", "/movies/123", "/movies/-1"]) {
    const fixture = await mount(route);
    try {
      expect(fixture.root.querySelector("h1")?.textContent).toBe("Film not found");
      expect(fixture.root.querySelector('[data-nav-id="back-to-films"]') === null).toBe(true);
      expect(document.activeElement?.getAttribute("data-nav-id")).toBe("overview");
    } finally {
      await fixture.dispose();
    }
  }
});

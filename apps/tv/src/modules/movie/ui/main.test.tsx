import "../../../testing/dom";
import { expect, spyOn, test } from "bun:test";
import { Window } from "happy-dom";
import { createRoot } from "react-dom/client";
import { act } from "react";
import { RouterProvider } from "@tanstack/react-router";
import { createFileHistory } from "../../../lib/file-history";
import { createTvRouter } from "../../../router";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Discovery } from "../../discovery/main";
import { queryOptions } from "../query-options/main";
import { mediaResponse } from "../../../testing/media-fixtures";

async function mount(route = "/") {
  const browser = new Window({
    url: `http://localhost/desktop/index.html?route=${encodeURIComponent(route)}`,
  });
  Object.assign(globalThis, {
    window: browser,
    document: browser.document,
    location: browser.location,
  });
  const wire = spyOn(globalThis, "fetch").mockImplementation(
    Object.assign(
      async (input: RequestInfo | URL, init?: RequestInit) => mediaResponse(input, init),
      {
        preconnect: globalThis.fetch.preconnect,
      },
    ),
  );
  const client = new QueryClient();
  await Promise.all([
    client.query(Discovery.queryOptions.rail({ section: "trending", category: "today" })),
    client.query(Discovery.queryOptions.rail({ section: "trailers", category: "popular" })),
    client.query(Discovery.queryOptions.rail({ section: "popular", category: "streaming" })),
    client.query(queryOptions.detail({ id: "693134" })),
    client.query(queryOptions.detail({ id: "1368337" })),
  ]);
  const root = document.createElement("div");
  const rootView = createRoot(root);
  const history = createFileHistory();
  const router = createTvRouter(client, history);
  document.body.append(root);
  await act(async () =>
    rootView.render(
      <QueryClientProvider client={client}>
        <RouterProvider router={router} />
      </QueryClientProvider>,
    ),
  );
  return {
    browser,
    root,
    async dispose() {
      await act(async () => rootView.unmount());
      history.destroy();
      client.clear();
      wire.mockRestore();
      await browser.happyDOM.close();
    },
  };
}

test("home film links navigate through the fixed-file router to live details and back", async () => {
  const fixture = await mount();
  const { root } = fixture;
  const scroll = spyOn(fixture.browser, "scrollTo");
  try {
    const arrival = root.querySelector<HTMLAnchorElement>('[data-nav-id="trending-movie-1368337"]');
    arrival?.focus();
    await act(async () => arrival?.click());
    expect(root.querySelector("h1")?.textContent).toBe("The Odyssey");
    expect(scroll).toHaveBeenCalledWith({ top: 0, left: 0, behavior: "instant" });
    expect(root.textContent).toContain("Christopher Nolan");
    expect(root.textContent).toContain("Where to watch");
    expect(root.querySelectorAll('article[data-nav-row="cast"]')).toHaveLength(10);
    expect(root.querySelector('[data-nav-row="cast"]')?.tagName).toBe("ARTICLE");
    expect(root.querySelector('[data-nav-row="cast"] button')).toBeNull();
    const back = root.querySelector<HTMLAnchorElement>('[data-nav-id="detail-back"]');
    expect(document.activeElement).toBe(back);
    expect(back?.textContent).toContain("Go back");
    expect(back?.querySelector("svg")).not.toBeNull();
    expect(root.querySelector('[data-slot="screen-tabs"]')).toBeNull();
    expect(root.querySelector('[data-nav-id="back-to-films"]') === null).toBe(true);
    expect(window.location.pathname).toBe("/desktop/index.html");
    await act(async () => {
      const popped = new Promise<void>((resolve) =>
        fixture.browser.addEventListener("popstate", () => resolve(), { once: true }),
      );
      back?.click();
      await popped;
    });
    expect(root.querySelector("h1")?.id).toBe("home-heading");
    expect(document.activeElement).toBe(
      root.querySelector('[data-nav-id="trending-movie-1368337"]'),
    );
    await act(async () =>
      root.querySelector<HTMLAnchorElement>('[data-nav-id="trending-movie-693134"]')?.click(),
    );
    expect(root.querySelector("#film-title")?.textContent).toBe("Dune: Part Two");
    const trailer = root.querySelector<HTMLAnchorElement>('[data-nav-row="videos"]');
    expect(trailer?.querySelector("img")?.getAttribute("src")).toContain("https://i.ytimg.com/");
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
    expect(document.activeElement?.getAttribute("data-nav-id")).toBe("detail-back");
    expect(root.querySelector('[data-nav-id="detail-back"]')?.getAttribute("href")).toBe(
      `http://localhost/desktop/index.html?route=${encodeURIComponent(home)}`,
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
    expect(sections).toEqual([
      "film-title",
      "videos-heading",
      "watch-heading",
      "cast-heading",
      "about-heading",
    ]);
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
      await act(async () => {
        await Bun.sleep(20);
      });
      expect(fixture.root.querySelector("h1")?.textContent).toBe("Unable to load movie details");
      expect(fixture.root.querySelector('[data-nav-id="back-to-films"]') === null).toBe(true);
      expect(document.activeElement?.getAttribute("data-nav-id")).toBe("detail-back");
    } finally {
      await fixture.dispose();
    }
  }
});

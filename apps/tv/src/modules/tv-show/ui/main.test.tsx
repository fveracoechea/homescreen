import "../../../testing/dom";
import { expect, spyOn, test } from "bun:test";
import { Window } from "happy-dom";
import { createRoot } from "react-dom/client";
import { act } from "react";
import { RouterProvider } from "@tanstack/react-router";
import { createFileHistory } from "../../../lib/file-history";
import { createTvRouter } from "../../../router";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { discoveryRpcResponse, mediaResponse } from "../../../testing/media-fixtures";
import { showRpcResponse } from "../../../testing/show-rpc-fixture";

async function mount(route: string, live = false) {
  const browser = new Window({
    url: `http://localhost/?route=${encodeURIComponent(route)}`,
  });
  Object.assign(globalThis, {
    window: browser,
    document: browser.document,
    location: browser.location,
  });
  const wire = !live
    ? spyOn(globalThis, "fetch").mockImplementation(
        Object.assign(
          async (input: RequestInfo | URL, init?: RequestInit) => mediaResponse(input, init),
          {
            preconnect: globalThis.fetch.preconnect,
          },
        ),
      )
    : undefined;
  const client = new QueryClient();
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
  if (!live)
    await act(async () => {
      await Bun.sleep(30);
    });
  return {
    root,
    browser,
    async dispose() {
      await act(async () => rootView.unmount());
      history.destroy();
      client.clear();
      wire?.mockRestore();
      await browser.happyDOM.close();
    },
  };
}

test("a TV deep link composes series metadata with aggregate cast roles and remote targets", async () => {
  const fixture = await mount("/tv/84773");
  const { root } = fixture;
  try {
    expect(root.querySelector("#show-title")?.textContent).toBe(
      "The Lord of the Rings: The Rings of Power",
    );
    expect(root.querySelector("dl")?.textContent).toContain("Series length3 Seasons,");
    expect(root.querySelector("#cast-heading")?.textContent).toBe("Series cast");
    expect(root.querySelectorAll('article[data-nav-row="cast"]')).toHaveLength(10);
    const galadriel = root.querySelector<HTMLElement>('[data-nav-id="cast-1321628"]');
    expect(galadriel?.getAttribute("aria-label")).toBe("Morfydd Clark, Galadriel");
    galadriel?.focus();
    expect(document.activeElement === galadriel).toBe(true);
    expect(root.textContent).toContain("First aired");
    expect(root.textContent).not.toContain("Release date (TMDB)");
    expect(root.querySelector('[data-nav-row="watch-region"]')).toBeNull();
    expect(root.querySelector('[data-nav-id="watch-source"]')).toBeNull();
    expect(root.textContent).not.toContain("Back to films");
    expect(root.textContent).not.toContain("Availability by JustWatch");
    expect(root.querySelector('[data-slot="tv-additional-details"]')?.textContent).toContain(
      "Spoken languagesEnglish",
    );
  } finally {
    await fixture.dispose();
  }
});

const liveDetails = {
  source: "live",
  region: "US",
  availability: {
    link: "https://www.themoviedb.org/tv/22/watch",
    flatrate: [{ id: 8, name: "US Stream", logo: null }],
    rent: [],
    buy: [],
    free: [],
    ads: [],
  },
  show: {
    id: 22,
    title: "Live series",
    originalTitle: "Original series",
    productionCompanies: ["Series studio"],
    productionCountries: ["United Kingdom"],
    networks: ["Original network"],
    year: "2022",
    overview: "A series overview.",
    artwork: null,
    poster: null,
    firstAirDate: "2022-05-01",
    creators: ["A creator"],
    genres: ["Drama"],
    languages: ["English"],
    originalLanguage: "en",
    runtimes: [45],
    seasons: 2,
    episodes: 16,
    rating: null,
    certification: "TV-14",
    votes: null,
    status: "Returning Series",
    tagline: "",
    trailers: [],
    cast: [],
    seasonSummaries: [
      {
        id: 101,
        number: 1,
        title: "Season 1",
        airDate: "2022-05-01",
        episodes: 8,
        overview: "The first season.",
        poster: "https://image.tmdb.org/t/p/w500/season.jpg",
      },
      {
        id: 102,
        number: 2,
        title: "Season 2",
        airDate: null,
        episodes: 0,
        overview: "",
        poster: null,
      },
      {
        id: 100,
        number: 0,
        title: "Specials",
        airDate: null,
        episodes: null,
        overview: "",
        poster: null,
      },
    ],
  },
};

async function flush() {
  await act(async () => {
    await Bun.sleep(20);
  });
}

test("live TV details place informational season cards between watch options and cast", async () => {
  const wire = spyOn(globalThis, "fetch").mockImplementation(
    Object.assign(
      async (input: RequestInfo | URL, init?: RequestInit) =>
        (await showRpcResponse(new Request(input, init), () => liveDetails)) ?? Response.error(),
      {
        preconnect: globalThis.fetch.preconnect,
      },
    ),
  );
  const page = await mount("/tv/22", true);
  try {
    await flush();
    expect(page.root.querySelector("#show-title")?.textContent).toBe("Live series");
    expect(page.root.querySelector("dl")?.textContent).toContain(
      "Series length2 Seasons, 16 total episodes",
    );
    expect(
      Array.from(page.root.querySelectorAll("dt")).some((field) => field.textContent === "Seasons"),
    ).toBe(false);
    expect(page.root.querySelector("dl")?.textContent).not.toContain("Budget");
    expect(page.root.querySelector("dl")?.textContent).not.toContain("Total runtime");
    expect(page.root.querySelector("dl")?.textContent).toContain("Original languageEnglish");
    expect(page.root.querySelector('[data-slot="detail-intro"] dl')).not.toBeNull();
    expect(page.root.textContent).not.toContain("Back to films");
    expect(page.root.textContent).toContain("No user score yet");
    expect(
      Array.from(page.root.querySelectorAll("h2")).map((heading) => heading.textContent),
    ).toEqual(["Where to watch", "Seasons 2", "Series cast", "About this series"]);
    const additional = page.root.querySelector('[data-slot="tv-additional-details"]');
    expect(additional?.textContent).toContain("NetworksOriginal network");
    expect(additional?.textContent).toContain("Episode runtime45 min");
    expect(additional?.textContent).not.toContain("Creators");
    const cards = page.root.querySelectorAll<HTMLElement>('article[data-nav-row="seasons"]');
    const [first, second, specials] = cards;
    if (!first || !second || !specials) throw new Error("Missing season cards");
    expect(Array.from(cards).map((card) => card.querySelector("h3")?.textContent)).toEqual([
      "Season 1 May 2022",
      "Season 2",
      "Specials",
    ]);
    const date = first.querySelector("time");
    expect(date?.dateTime).toBe("2022-05-01");
    expect(date?.textContent).toContain("May");
    expect(first.textContent).toContain("8 episodes");
    expect(first.textContent).toContain("The first season.");
    expect(second.textContent).toContain("No episodes yet");
    expect(second.textContent).toContain("No description available.");
    expect(specials.textContent).not.toContain("episodes");
    expect(specials.querySelector("time")).toBeNull();
    expect(
      page.root.querySelectorAll('article[data-nav-row="seasons"] :is(a, button)'),
    ).toHaveLength(0);
    first.focus();
    page.browser.document.dispatchEvent(
      new page.browser.KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true }),
    );
    expect(document.activeElement === second).toBe(true);
    expect(page.root.querySelector('[data-nav-id="watch-source"]')).toBeNull();
    expect(page.root.textContent).not.toContain("Availability by JustWatch");
    expect(page.root.textContent).not.toContain("not live");
  } finally {
    await page.dispose();
    wire.mockRestore();
  }
});

test("future seasons retain the planned date and show Not released instead of episode count", async () => {
  const wire = spyOn(globalThis, "fetch").mockImplementation(
    Object.assign(
      async (input: RequestInfo | URL, init?: RequestInit) =>
        (await showRpcResponse(new Request(input, init), () => ({
          ...liveDetails,
          show: {
            ...liveDetails.show,
            seasonSummaries: [
              {
                id: 102,
                number: 2,
                title: "Season 2",
                airDate: "2099-12-01",
                episodes: 10,
                overview: "",
                poster: null,
              },
            ],
          },
        }))) ?? Response.error(),
      { preconnect: globalThis.fetch.preconnect },
    ),
  );
  const page = await mount("/tv/22", true);
  try {
    await flush();
    const card = page.root.querySelector('[data-nav-id="season-102"]');
    expect(card?.querySelector("h3")?.textContent).toBe("Season 2 December 2099");
    expect(card?.textContent).toContain("Not released");
    expect(card?.textContent).not.toContain("10 episodes");
  } finally {
    await page.dispose();
    wire.mockRestore();
  }
});

test("TV header places its kind above the title and certification and genres below", async () => {
  const wire = spyOn(globalThis, "fetch").mockImplementation(
    Object.assign(
      async (input: RequestInfo | URL, init?: RequestInit) =>
        (await showRpcResponse(new Request(input, init), () => liveDetails)) ?? Response.error(),
      {
        preconnect: globalThis.fetch.preconnect,
      },
    ),
  );
  const page = await mount("/tv/22", true);
  try {
    await flush();
    const header = page.root.querySelector("#show-title")?.closest("header");
    if (!header) throw new Error("Missing TV header");
    expect(header.querySelector("p")?.textContent).toBe("TV series");
    expect(header.querySelector('[aria-label="TV show information"]')?.textContent).toBe(
      "TV-14Drama",
    );
    expect(header.querySelector('[aria-label="US certification"]')?.textContent).toBe("TV-14");
    expect(header.querySelectorAll("svg")).toHaveLength(0);
    expect(page.root.querySelector('[data-slot="release-date"]')?.textContent).toBe(
      "May 2022, Returning Series",
    );
    expect(header.textContent.indexOf("TV series")).toBeLessThan(
      header.textContent.indexOf(liveDetails.show.title),
    );
    expect(page.root.textContent).not.toContain("min per episode");
    expect(page.root.querySelector("dl")?.textContent).not.toContain("Genres");
  } finally {
    await page.dispose();
    wire.mockRestore();
  }
});

test("live TV cards open internal details and Back restores the selected category and card focus", async () => {
  const detailRead = Promise.withResolvers<void>();
  const wire = spyOn(globalThis, "fetch").mockImplementation(
    Object.assign(
      async (input: RequestInfo | URL, init?: RequestInit) => {
        const request = new Request(input, init);
        const path = new URL(request.url).pathname;
        if (path !== "/media/rpc") return mediaResponse(request);
        const show = await showRpcResponse(request, () => liveDetails);
        if (show) {
          await detailRead.promise;
          return show;
        }
        const { id, title, overview, year, artwork, poster } = liveDetails.show;
        return discoveryRpcResponse(request, {
          source: "live",
          items: [{ id, title, overview, year, artwork, poster, kind: "tv", trailer: null }],
        });
      },
      { preconnect: globalThis.fetch.preconnect },
    ),
  );
  const page = await mount("/?trending=week&popular=tv", true);
  try {
    await flush();
    const link = page.root.querySelector<HTMLAnchorElement>('[data-nav-id="popular-tv-22"]');
    expect(link?.getAttribute("target")).toBeNull();
    expect(link?.href).toContain("%2Ftv%2F22");
    await act(async () => link?.focus());
    await flush();
    await act(async () => link?.click());
    await flush();
    expect(page.root.querySelector('[aria-label="Loading TV details"]')).not.toBeNull();
    expect(page.root.querySelector("main h1")?.textContent).toBe("Live series");
    detailRead.resolve();
    await flush();
    expect(page.root.querySelector("#show-title")?.textContent).toBe("Live series");
    expect(document.activeElement?.getAttribute("data-nav-id")).toBe("detail-back");
    await act(async () => {
      page.browser.history.back();
      await page.browser.happyDOM.whenAsyncComplete();
    });
    await flush();
    await flush();
    expect(page.root.querySelector("#popular-tab-tv")?.getAttribute("aria-selected")).toBe("true");
    expect(page.root.querySelector("#trending-tab-week")?.getAttribute("aria-selected")).toBe(
      "true",
    );
    for (let attempt = 0; attempt < 50; attempt += 1) {
      if (document.activeElement?.getAttribute("data-nav-id") === "popular-tv-22") break;
      await flush();
    }
    expect(document.activeElement?.getAttribute("data-nav-id")).toBe("popular-tv-22");
    await act(async () =>
      page.root.querySelector<HTMLAnchorElement>('[data-nav-id="popular-tv-22"]')?.click(),
    );
    await flush();
    await act(async () => {
      page.root.querySelector<HTMLAnchorElement>('[data-nav-id="detail-back"]')?.click();
      await page.browser.happyDOM.whenAsyncComplete();
    });
    await flush();
    expect(page.root.querySelector("#popular-tab-tv")?.getAttribute("aria-selected")).toBe("true");
    expect(document.activeElement?.getAttribute("data-nav-id")).toBe("popular-tv-22");
  } finally {
    await page.dispose();
    wire.mockRestore();
  }
});

test("TV details always use US availability and retain the Home return location", async () => {
  const regions: (string | null)[] = [];
  const wire = spyOn(globalThis, "fetch").mockImplementation(
    Object.assign(
      async (input: RequestInfo | URL, init?: RequestInit) =>
        (await showRpcResponse(new Request(input, init), ({ region = "US" }) => {
          regions.push(region);
          return {
            ...liveDetails,
            region,
            availability: {
              ...liveDetails.availability,
              flatrate: [{ id: 8, name: `${region} Stream`, logo: null }],
            },
            show: {
              ...liveDetails.show,
              certification: null,
              genres: [],
              seasonSummaries: [],
              runtimes: [],
            },
          };
        })) ?? Response.error(),
      { preconnect: globalThis.fetch.preconnect },
    ),
  );
  const page = await mount("/tv/22?region=GB&returnTo=%2F%3Fpopular%3Dtv", true);
  try {
    await flush();
    expect(
      page.root.querySelector('[aria-labelledby="watch-flatrate"] [aria-label="US Stream"]'),
    ).not.toBeNull();
    expect(page.root.querySelector("#seasons-heading")).toBeNull();
    expect(page.root.querySelector('[aria-label="TV show information"]')).toBeNull();
    expect(page.root.querySelector('[aria-label="US certification"]')).toBeNull();
    expect(page.root.textContent).not.toContain("min per episode");
    expect(page.root.querySelector("dl")?.textContent).not.toContain("Total runtime");
    expect(regions).toEqual(["US"]);
    expect(page.root.querySelector('[data-nav-row="watch-region"]')).toBeNull();
    expect(page.root.querySelector('[aria-label="GB Stream"]')).toBeNull();
    expect(page.root.querySelector('[data-nav-id="detail-back"]')?.getAttribute("href")).toContain(
      "popular%3Dtv",
    );
  } finally {
    await page.dispose();
    wire.mockRestore();
  }
});

test("TV details recover without moving focus away from another control", async () => {
  const pending = Promise.withResolvers<Response>();
  const retry = Promise.withResolvers<void>();
  const wire = spyOn(globalThis, "fetch").mockImplementation(
    Object.assign(() => pending.promise, { preconnect: globalThis.fetch.preconnect }),
  );
  const page = await mount("/tv/22", true);
  try {
    expect(page.root.querySelector('[aria-label="Loading TV details"]') !== null).toBe(true);
    expect(page.root.querySelectorAll('[aria-busy="true"] [data-nav-id]')).toHaveLength(0);
    expect(page.root.querySelector('[data-slot="screen-tabs"]')).toBeNull();
    expect(page.root.querySelector('[data-nav-id="detail-back"]')?.textContent).toContain(
      "Go back",
    );
    pending.resolve(new Response("Unavailable", { status: 503 }));
    await flush();
    expect(page.root.querySelector('[role="alert"]')?.textContent).toContain(
      "Unable to load TV details",
    );
    const button = page.root.querySelector<HTMLButtonElement>('[data-nav-id="retry-tv-details"]');
    expect(button?.textContent).toContain("Try again");
    page.root.querySelector<HTMLElement>(":focus")?.blur();
    page.browser.document.dispatchEvent(
      new page.browser.KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true }),
    );
    expect(document.activeElement).toBe(button);
    expect(wire).toHaveBeenCalledTimes(1);
    wire.mockImplementation(
      Object.assign(
        async (input: RequestInfo | URL, init?: RequestInit) => {
          await retry.promise;
          return (
            (await showRpcResponse(new Request(input, init), () => liveDetails)) ?? Response.error()
          );
        },
        {
          preconnect: globalThis.fetch.preconnect,
        },
      ),
    );
    await act(async () => button?.click());
    await flush();
    expect(document.activeElement).toBe(button);
    expect(button?.textContent).toContain("Retrying");
    expect(button?.getAttribute("aria-disabled")).toBe("true");
    await act(async () => button?.click());
    expect(wire).toHaveBeenCalledTimes(2);

    const backToTop = page.root.querySelector<HTMLButtonElement>('[data-nav-id="back-to-top"]');
    backToTop?.focus();
    expect(document.activeElement).toBe(backToTop);
    retry.resolve();
    await flush();
    expect(page.root.querySelector("#show-title")?.textContent).toBe("Live series");
    expect(page.root.querySelector('[role="alert"]')).toBeNull();
    expect(document.activeElement).toBe(backToTop);
  } finally {
    await page.dispose();
    wire.mockRestore();
  }
});

test("unknown TV deep links retain an actionable home recovery", async () => {
  const fixture = await mount("/tv/99999999999");
  const { root } = fixture;
  try {
    expect(root.querySelector("h1")?.textContent).toBe("Unable to load TV details");
    await act(async () =>
      root.querySelector<HTMLAnchorElement>('[data-nav-id="detail-back"]')?.click(),
    );
    await flush();
    await flush();
    expect(root.querySelector("h1")?.id).toBe("home-heading");
  } finally {
    await fixture.dispose();
  }
});

import { expect, spyOn, test } from "bun:test";
import { Window } from "happy-dom";
import { render } from "preact";
import { act } from "preact/test-utils";
import { environmentManager, QueryClient, QueryClientProvider } from "@tanstack/preact-query";
import { FileLocationProvider } from "../../../lib/file-location";
import { App } from "../../../App";
import type { LiveFilmDetails, LiveShowDetails } from "../../media-catalog/main";

const film: LiveFilmDetails = {
  source: "live",
  region: "US",
  availability: null,
  film: {
    id: 11,
    title: "First movie",
    year: "2026",
    overview: "A plot we should not show.",
    artwork: null,
    poster: null,
    certification: "PG",
    genres: ["Adventure"],
    runtime: 105,
    tagline: "Beyond the horizon.",
    releaseDate: "2026-01-01",
    status: "Released",
    budget: null,
    originalLanguage: "en",
    rating: null,
    votes: null,
    directors: [],
    languages: [],
    cast: [],
    trailers: [],
  },
};
const show: LiveShowDetails = {
  source: "live",
  region: "US",
  availability: null,
  show: {
    id: 22,
    title: "Second series",
    year: "2026",
    overview: "A different plot.",
    artwork: null,
    poster: null,
    certification: "TV-14",
    genres: ["Drama"],
    tagline: "",
    firstAirDate: "2026-01-01",
    status: "Returning Series",
    originalLanguage: "en",
    rating: null,
    votes: null,
    creators: [],
    languages: [],
    runtimes: [45],
    seasons: 1,
    episodes: 8,
    seasonSummaries: [],
    cast: [],
    trailers: [],
  },
};
const items = [
  { ...film.film, kind: "movie", trailer: null },
  { ...show.show, kind: "tv", trailer: null },
];

async function settle() {
  await act(async () => {
    await Bun.sleep(20);
  });
}

async function mount(respond: (url: URL) => Promise<Response>) {
  const browser = new Window({ url: "http://localhost/" });
  Object.assign(globalThis, {
    window: browser,
    document: browser.document,
    location: browser.location,
  });
  const timer = spyOn(globalThis, "setTimeout");
  const wire = spyOn(globalThis, "fetch").mockImplementation(
    Object.assign((input: RequestInfo | URL) => respond(new URL(new Request(input).url)), {
      preconnect: globalThis.fetch.preconnect,
    }),
  );
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const root = document.createElement("div");
  document.body.append(root);
  await act(() =>
    render(
      <QueryClientProvider client={client}>
        <FileLocationProvider>
          <App />
        </FileLocationProvider>
      </QueryClientProvider>,
      root,
    ),
  );
  return {
    root,
    client,
    async expireHighlight() {
      const scheduled = timer.mock.calls.filter((call) => call[1] === 10000).at(-1);
      if (!scheduled) throw new Error("Missing 10-second highlight timer");
      await act(() => scheduled[0]());
      await settle();
    },
    async dispose() {
      await act(() => render(null, root));
      client.clear();
      wire.mockRestore();
      timer.mockRestore();
      await browser.happyDOM.close();
    },
  };
}

test("highlight shares Trending Today and shows detail facts instead of the plot", async () => {
  const requests: string[] = [];
  const page = await mount(async (url) => {
    requests.push(url.pathname + url.search);
    return Response.json(
      url.pathname === "/media/movies/11"
        ? film
        : url.pathname === "/media/tv/22"
          ? show
          : { source: "live", items },
    );
  });
  try {
    await settle();
    await settle();
    await settle();
    expect(page.root.querySelector("#featured-title")?.textContent).toBe("First movie");
    const hero = page.root.querySelector('[aria-labelledby="featured-title"]');
    expect(hero?.textContent).toContain("Movie");
    expect(hero?.textContent).toContain("PGAdventure1h 45m");
    expect(hero?.textContent).toContain("Beyond the horizon.");
    expect(hero?.textContent).not.toContain("A plot we should not show.");
    expect(hero?.textContent).not.toContain("Browse films");
    const button = hero?.querySelector<HTMLAnchorElement>('[data-nav-id="featured-details"]');
    expect(button?.textContent).toBe("See more");
    expect(button?.classList.contains("bg-[var(--color-panel)]")).toBe(true);
    expect(button?.href).toContain("%2Fmovies%2F11");
    expect(button?.querySelector("svg")?.classList.contains("lucide-clapperboard")).toBe(true);
    expect(
      requests.filter((path) => path.includes("section=trending&category=today")),
    ).toHaveLength(1);
  } finally {
    await page.dispose();
  }
});

test("highlight waits for its next details, restarts the timer and loops through movies and TV", async () => {
  const next = Promise.withResolvers<Response>();
  const detailsRequested: string[] = [];
  const page = await mount(async (url) => {
    if (url.pathname === "/media/movies/11") {
      detailsRequested.push("movie");
      return Response.json(film);
    }
    if (url.pathname === "/media/tv/22") {
      detailsRequested.push("tv");
      return next.promise;
    }
    return Response.json({ source: "live", items });
  });
  try {
    await settle();
    await settle();
    await settle();
    expect(detailsRequested).toEqual(["movie", "tv"]);
    expect(page.root.querySelector("#featured-title")?.textContent).toBe("First movie");
    await page.expireHighlight();
    expect(page.root.querySelector("#featured-title")?.textContent).toBe("First movie");
    next.resolve(Response.json(show));
    await settle();
    await settle();
    expect(page.root.querySelector("#featured-title")?.textContent).toBe("Second series");
    const hero = page.root.querySelector('[aria-labelledby="featured-title"]');
    expect(hero?.textContent).toContain("TV series");
    expect(hero?.textContent).toContain("TV-14Drama");
    expect(hero?.textContent).not.toContain("A different plot.");
    expect(Array.from(hero?.querySelectorAll("p") ?? [], (p) => p.textContent)).toEqual([
      "TV series",
    ]);
    const button = hero?.querySelector<HTMLAnchorElement>('[data-nav-id="featured-details"]');
    expect(button?.href).toContain("%2Ftv%2F22");
    expect(button?.querySelector("svg")?.classList.contains("lucide-tv")).toBe(true);
    await page.expireHighlight();
    expect(page.root.querySelector("#featured-title")?.textContent).toBe("First movie");
    expect(detailsRequested).toEqual(["movie", "tv"]);
  } finally {
    next.resolve(Response.json(show));
    await page.dispose();
  }
});

test("Home stays visible and recovers when the next highlight fails to load", async () => {
  const third = { ...film.film, id: 33, title: "Third movie" };
  let reachable = false;
  let thirdRequests = 0;
  const wasServer = environmentManager.isServer();
  environmentManager.setIsServer(() => false);
  const interval = spyOn(globalThis, "setInterval");
  const page = await mount(async (url) => {
    if (url.pathname === "/media/movies/11") return Response.json(film);
    if (url.pathname === "/media/tv/22") return Response.json(show);
    if (url.pathname === "/media/movies/33") {
      thirdRequests += 1;
      if (!reachable) return new Response(null, { status: 503 });
      return Response.json({ ...film, film: third });
    }
    return Response.json({
      source: "live",
      items: [...items, { ...third, kind: "movie", trailer: null }],
    });
  });
  try {
    for (let pass = 0; pass < 3; pass += 1) await settle();
    expect(page.root.querySelector("#featured-title")?.textContent).toBe("First movie");
    await page.expireHighlight();
    await settle();
    await page.expireHighlight();
    expect(thirdRequests).toBe(1);
    expect(page.root.textContent).not.toContain("Unable to load recommendations");
    const current = page.root.querySelector("#featured-title");
    expect(current?.textContent).toBe("Second series");
    expect(current?.closest("[hidden]")).toBeNull();
    expect(page.root.querySelector("#trending-heading")?.closest("[hidden]")).toBeNull();

    reachable = true;
    await act(() => interval.mock.calls.find((call) => call[1] === 30000)?.[0]());
    await settle();
    expect(page.root.querySelector("#featured-title")?.textContent).toBe("Third movie");
    expect(thirdRequests).toBe(2);
  } finally {
    await page.dispose();
    interval.mockRestore();
    environmentManager.setIsServer(() => wasServer);
  }
});

test("a failed first highlight has its own retry without hiding recommendations", async () => {
  let reachable = false;
  const page = await mount(async (url) => {
    if (url.pathname === "/media/movies/11")
      return reachable ? Response.json(film) : new Response(null, { status: 503 });
    if (url.pathname === "/media/tv/22") return Response.json(show);
    return Response.json({ source: "live", items });
  });
  try {
    for (let pass = 0; pass < 3; pass += 1) await settle();
    expect(page.root.textContent).toContain("Unable to load the featured title");
    expect(page.root.querySelector("#trending-heading")?.closest("[hidden]")).toBeNull();
    reachable = true;
    await act(() =>
      page.root.querySelector<HTMLButtonElement>('[data-nav-id="retry-highlight"]')?.click(),
    );
    await settle();
    expect(page.root.querySelector("#featured-title")?.textContent).toBe("First movie");
  } finally {
    await page.dispose();
  }
});

test.each(["today", "popular"])(
  "%s failure shows one retry panel and Your apps, then recovers without offline titles",
  async (failure) => {
    let unavailable = true;
    const page = await mount(async (url) => {
      if (
        unavailable &&
        ((failure === "today" && url.searchParams.get("category") === "today") ||
          (failure === "popular" && url.searchParams.get("section") === "popular"))
      )
        throw new TypeError("Network unavailable");
      return Response.json(
        url.pathname === "/media/movies/11"
          ? film
          : url.pathname === "/media/tv/22"
            ? show
            : { source: "live", items },
      );
    });
    try {
      for (let pass = 0; pass < 5; pass += 1) await settle();
      expect(page.root.textContent).toContain("Unable to load recommendations");
      expect(page.root.querySelector('[data-nav-row="app-tiles"]')?.closest("[hidden]")).toBeNull();
      expect(page.root.querySelector('[data-nav-row="app-tiles"]') !== null).toBe(true);
      const hero = page.root.querySelector("#featured-title");
      expect(!hero || hero.closest("[hidden]") !== null).toBe(true);
      expect(page.root.querySelector("#trending-heading")?.closest("[hidden]") !== null).toBe(true);
      expect(page.root.textContent).not.toContain("Dune: Part Two");
      unavailable = false;
      await act(() =>
        page.root.querySelector<HTMLButtonElement>('[data-nav-id="retry-home"]')?.click(),
      );
      for (let pass = 0; pass < 5; pass += 1) await settle();
      expect(page.root.querySelector('[data-nav-id="retry-home"]') === null).toBe(true);
      expect(page.root.querySelector("#featured-title")?.textContent).toBe("First movie");
      expect(page.root.querySelector("#featured-title")?.closest("[hidden]")).toBeNull();
    } finally {
      await page.dispose();
    }
  },
);

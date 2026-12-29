import "../../testing/dom";
import { expect, spyOn, test, vi } from "bun:test";
import { Window } from "happy-dom";
import { createRoot } from "react-dom/client";
import { act } from "react";
import {
  isCancelledError,
  QueryClient,
  QueryClientProvider,
  QueryObserver,
} from "@tanstack/react-query";
import { RouterProvider } from "@tanstack/react-router";
import { Schema } from "effect";
import { createFileHistory } from "../../lib/file-history";
import { createTvRouter } from "../../router";
import {
  discoveryRpcResponse,
  filmRpcResponse,
  weatherRpcResponse,
} from "../../testing/media-fixtures";
import { Movie, type LiveFilmDetails } from "../movie/main";
import { Discovery } from "./main";

const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });

const movie = {
  id: 11,
  title: "A live film",
  overview: "Current movie metadata.",
  year: "2026",
  artwork: null,
  poster: null,
};
const discoveryMovie = { ...movie, kind: "movie", trailer: null } as const;
const detail: LiveFilmDetails = {
  source: "live",
  region: "US",
  availability: null,
  film: {
    ...movie,
    runtime: 120,
    status: "Released",
    tagline: "",
    releaseDate: "2026-01-01",
    budget: 200000000,
    originalTitle: "Un film",
    productionCompanies: ["Live studio"],
    productionCountries: ["France"],
    revenue: 450000000,
    originalLanguage: "fr",
    rating: 8,
    certification: "PG-13",
    votes: 40,
    genres: ["Drama"],
    directors: ["Live director"],
    languages: ["English"],
    cast: [{ id: 1, name: "Live actor", character: "A role", portrait: null }],
    trailers: [{ key: "AbCdEfGhI_1", name: "Live trailer" }],
  },
};

async function recommendationsResponse(request: Request) {
  const { pathname } = new URL(request.url);
  const rail = { source: "live", items: [discoveryMovie] };
  const weather = await weatherRpcResponse(request);
  if (weather) return weather;
  if (pathname === "/media/rpc")
    return (
      (await filmRpcResponse(request.clone(), () => detail)) ?? discoveryRpcResponse(request, rail)
    );
  return Response.json(rail);
}

test("the Today Query rejects unsafe wire images without retrying", async () => {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: 1 } } });
  const browser = new Window({ url: "http://127.0.0.1:3012/" });
  Object.assign(globalThis, { location: browser.location });
  const wire = spyOn(globalThis, "fetch").mockImplementation(
    Object.assign(
      async (input: RequestInfo | URL, init?: RequestInit) =>
        discoveryRpcResponse(new Request(input, init), {
          source: "live",
          items: [{ ...discoveryMovie, poster: "https://untrusted.example/poster.jpg" }],
        }),
      { preconnect: globalThis.fetch.preconnect },
    ),
  );
  try {
    const today = Discovery.queryOptions.rail({ section: "trending", category: "today" });
    const result = await queryClient.fetchQuery(today).catch((error: unknown) => error);
    expect(result).toHaveProperty("_tag", "MediaUnavailable");
    expect(queryClient.getQueryData(today.queryKey)).toBeUndefined();
    expect(wire).toHaveBeenCalledTimes(1);
  } finally {
    queryClient.clear();
    wire.mockRestore();
    await browser.happyDOM.close();
  }
});

test("the rentals Query sends its region over RPC and recovers using the same key", async () => {
  const queryClient = new QueryClient();
  const browser = new Window({ url: "http://127.0.0.1:3012/" });
  Object.assign(globalThis, { location: browser.location });
  const requests: Request[] = [];
  const fetchFixture = spyOn(globalThis, "fetch").mockImplementation(
    Object.assign(
      async (input: RequestInfo | URL, init?: RequestInit) => {
        const request = new Request(input, init);
        requests.push(request.clone());
        if (requests.length === 1) return new Response("private upstream details", { status: 503 });
        return discoveryRpcResponse(request, { source: "live", items: [discoveryMovie] });
      },
      { preconnect: globalThis.fetch.preconnect },
    ),
  );
  try {
    const query = Discovery.queryOptions.rail({
      section: "popular",
      category: "rent",
      region: "CA",
    });
    expect([...query.queryKey]).toEqual([
      "live-media",
      "discovery",
      { section: "popular", category: "rent", region: "CA" },
    ]);
    const failed = await queryClient.fetchQuery(query).catch((error: unknown) => error);
    expect(failed).toHaveProperty("_tag", "MediaUnavailable");
    expect(requests).toHaveLength(1);
    const request = requests[0];
    if (!request) throw new Error("Missing rentals request");
    expect(new URL(request.url).pathname).toBe("/media/rpc");
    expect(request.method).toBe("POST");
    expect(await request.json()).toMatchObject({
      tag: "Discovery",
      payload: { section: "popular", category: "rent", region: "CA" },
    });
    expect(await queryClient.fetchQuery(query)).toEqual({
      source: "live",
      items: [discoveryMovie],
    });
    expect(queryClient.getQueryState(query.queryKey)?.status).toBe("success");
  } finally {
    queryClient.clear();
    fetchFixture.mockRestore();
    await browser.happyDOM.close();
  }
});

test.each(["RPC outage", "HTTP outage", "offline"])(
  "%s starts only one Trailer RPC per Query refresh",
  async (failure) => {
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: 3 } } });
    const browser = new Window({ url: "http://127.0.0.1:3012/" });
    Object.assign(globalThis, { location: browser.location });
    let available = false;
    const readId = Schema.decodeUnknownSync(
      Schema.Struct({ id: Schema.Union([Schema.Int, Schema.String]) }),
    );
    const wire = spyOn(globalThis, "fetch").mockImplementation(
      Object.assign(
        async (input: RequestInfo | URL, init?: RequestInit) => {
          const request = new Request(input, init);
          if (available) return discoveryRpcResponse(request, { source: "live", items: [] });
          if (failure === "offline") throw new TypeError("Failed to fetch");
          if (failure === "HTTP outage") return new Response(null, { status: 503 });
          const { id: requestId } = readId(await request.json());
          return Response.json(
            [
              {
                _tag: "Exit",
                requestId,
                exit: {
                  _tag: "Failure",
                  cause: [{ _tag: "Fail", error: { _tag: "MediaUnavailable" } }],
                },
              },
            ],
            { headers: { "homescreen-media-recovery": "retry" } },
          );
        },
        { preconnect: globalThis.fetch.preconnect },
      ),
    );
    vi.useFakeTimers();
    const options = Discovery.queryOptions.rail({ section: "trailers", category: "popular" });
    const observer = new QueryObserver(queryClient, options);
    let settled = Promise.withResolvers<void>();
    const unsubscribe = observer.subscribe(({ fetchStatus }) => {
      if (fetchStatus === "idle") settled.resolve();
    });
    try {
      await settled.promise;
      expect(observer.getCurrentResult().error).toHaveProperty("_tag", "MediaUnavailable");
      vi.advanceTimersByTime(29999);
      expect(wire).toHaveBeenCalledTimes(1);

      settled = Promise.withResolvers<void>();
      vi.advanceTimersByTime(1);
      await settled.promise;
      expect(observer.getCurrentResult().error).toHaveProperty("_tag", "MediaUnavailable");
      expect(wire).toHaveBeenCalledTimes(2);

      available = true;
      settled = Promise.withResolvers<void>();
      vi.advanceTimersByTime(30000);
      await settled.promise;
      expect(observer.getCurrentResult().data).toEqual({ source: "live", items: [] });
      expect(wire).toHaveBeenCalledTimes(3);
    } finally {
      unsubscribe();
      queryClient.clear();
      vi.useRealTimers();
      wire.mockRestore();
      await browser.happyDOM.close();
    }
  },
  2000,
);

test("cancelling the Today Query aborts its HTTP request", async () => {
  const browser = new Window({ url: "http://127.0.0.1:3012/" });
  Object.assign(globalThis, { location: browser.location });
  const started = Promise.withResolvers<void>();
  const cancelled = Promise.withResolvers<void>();
  const wire = spyOn(globalThis, "fetch").mockImplementation(
    Object.assign(
      async (input: RequestInfo | URL, init?: RequestInit) => {
        const request = new Request(input, init);
        request.signal.addEventListener("abort", () => cancelled.resolve(), { once: true });
        started.resolve();
        await cancelled.promise;
        return discoveryRpcResponse(request, { source: "live", items: [] });
      },
      { preconnect: globalThis.fetch.preconnect },
    ),
  );
  try {
    const today = Discovery.queryOptions.rail({ section: "trending", category: "today" });
    const fetched = client.fetchQuery(today).catch((error: unknown) => error);
    await started.promise;
    await client.cancelQueries({ queryKey: today.queryKey });
    expect(isCancelledError(await fetched)).toBe(true);
    await cancelled.promise;
    expect(client.getQueryData(today.queryKey)).toBeUndefined();
  } finally {
    cancelled.resolve();
    client.clear();
    wire.mockRestore();
    await browser.happyDOM.close();
  }
}, 2000);

function expectAdditionalMovieDetails(root: Element) {
  const additional = root.querySelector('[data-slot="movie-additional-details"]');
  expect(additional?.textContent).toContain("Production companiesLive studio");
  expect(additional?.textContent).toContain("Production countriesFrance");
  expect(additional?.textContent).toContain("Box office$450,000,000");
  expect(additional?.textContent).not.toContain("Budget");
}

function stubFilm(value: LiveFilmDetails = detail, onRegion?: (region: string) => void) {
  return Object.assign(
    async (input: RequestInfo | URL, init?: RequestInit) =>
      (await filmRpcResponse(new Request(input, init), (_id, region) => {
        onRegion?.(region);
        return value;
      })) ?? new Response("Unexpected RPC", { status: 400 }),
    { preconnect: globalThis.fetch.preconnect },
  );
}

async function flush() {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 20));
  });
}

async function mount(route = "/") {
  const browser = new Window({
    url: `http://127.0.0.1:3012/${route === "/" ? "" : `?route=${encodeURIComponent(route)}`}`,
  });
  Object.assign(globalThis, {
    window: browser,
    document: browser.document,
    location: browser.location,
  });
  document.head.innerHTML = '<meta name="homescreen-media" content="live">';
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
    root,
    browser,
    async dispose() {
      await act(async () => rootView.unmount());
      history.destroy();
      client.clear();
      await browser.happyDOM.close();
    },
  };
}

test("movie header groups certification, genres and runtime beneath the title", async () => {
  const wire = spyOn(globalThis, "fetch").mockImplementation(stubFilm());
  const page = await mount("/movies/11");
  try {
    await flush();
    const heading = page.root.querySelector("#film-title");
    const header = heading?.closest("header");
    if (!heading || !header) throw new Error("Missing movie header");
    expect(header.getAttribute("data-slot")).toBe("detail-header");
    expect(heading.getAttribute("data-slot")).toBe("detail-title");
    expect(header.querySelector("p")?.textContent).toBe("Movie");
    expect(header.querySelector('[aria-label="US certification"]')?.textContent).toBe("PG-13");
    expect(header.querySelector('[aria-label="Movie information"]')?.textContent).toBe(
      "PG-13Drama2h 0m",
    );
    expect(header.querySelectorAll("svg")).toHaveLength(1);
    expect(header.querySelectorAll('[data-slot="detail-facts"] > li')).toHaveLength(2);
    expect(
      Array.from(header.querySelectorAll('[data-slot="classification-group"]')).map(
        (group) => group.textContent,
      ),
    ).toEqual(["PG-13Drama"]);
    expect(header.textContent.indexOf("Movie")).toBeLessThan(
      header.textContent.indexOf(detail.film.title),
    );
    expect(page.root.querySelector("dl")?.textContent).toContain("Original language");
    expect(page.root.querySelector("dl")?.textContent).not.toContain("Genres");
    expect(page.root.querySelector('[data-slot="detail-intro"] dl')).not.toBeNull();
    const overview = page.root.querySelector('[data-slot="detail-overview"]');
    expect(overview?.querySelector("h3")?.textContent).toBe("Synopsis");
    expect(page.root.querySelector("main section:last-child #about-heading")?.textContent).toBe(
      "About this movie",
    );
    expect(overview?.querySelector("p")?.textContent).toBe(detail.film.overview);
    expectAdditionalMovieDetails(page.root);
  } finally {
    await page.dispose();
    wire.mockRestore();
  }
});

test.each([
  { certification: null, genres: ["Drama"], runtime: 0, text: "Drama" },
  { certification: "R", genres: [], runtime: 45, text: "R45m" },
  { certification: null, genres: [], runtime: 0, text: undefined },
])("movie header omits missing facts without empty separators: %j", async (facts) => {
  const wire = spyOn(globalThis, "fetch").mockImplementation(
    stubFilm({ ...detail, film: { ...detail.film, ...facts } }),
  );
  const page = await mount("/movies/11");
  try {
    await flush();
    const header = page.root.querySelector("#film-title")?.closest("header");
    expect(header?.querySelector('[aria-label="Movie information"]')?.textContent).toBe(facts.text);
    expect(header?.querySelector('[aria-label="US certification"]')?.textContent ?? null).toBe(
      facts.certification,
    );
  } finally {
    await page.dispose();
    wire.mockRestore();
  }
});

test.each([
  { releaseDate: "2026-11-20", status: "Released", expected: "November 2026, Released" },
  {
    releaseDate: "2027-12-15",
    status: "Post Production",
    expected: "December 2027, Post Production",
  },
])("release date includes month, year and status: %j", async (release) => {
  const wire = spyOn(globalThis, "fetch").mockImplementation(
    stubFilm({
      ...detail,
      film: { ...detail.film, releaseDate: release.releaseDate, status: release.status },
    }),
  );
  const page = await mount("/movies/11");
  try {
    await flush();
    const content = page.root.querySelector('[data-slot="detail-content"]');
    const field = content?.querySelector('[data-slot="release-date"]');
    expect(field?.textContent).toBe(release.expected);
    expect(content?.textContent?.split(release.expected)).toHaveLength(2);
    expect(content?.querySelector('[data-slot="inline"]')).toBeNull();
  } finally {
    await page.dispose();
    wire.mockRestore();
  }
});

test("a failed rail refresh leaves recommendations visible and retries only that rail", async () => {
  const items = [discoveryMovie, { ...discoveryMovie, id: 12, title: "Another live film" }];
  const wire = spyOn(globalThis, "fetch").mockImplementation(
    Object.assign(
      async (input: RequestInfo | URL, init?: RequestInit) => {
        const request = new Request(input, init);
        return (
          (await weatherRpcResponse(request.clone())) ??
          discoveryRpcResponse(request, { source: "live", items })
        );
      },
      {
        preconnect: globalThis.fetch.preconnect,
      },
    ),
  );
  const fixture = await mount();
  try {
    await flush();
    await flush();
    expect(fixture.root.querySelector("#trending-panel")?.textContent).toContain(movie.title);
    wire.mockRejectedValue(new Error("upstream unavailable"));
    await act(async () => {
      await client.refetchQueries({
        queryKey: Discovery.queryOptions.rail({ section: "trending", category: "today" }).queryKey,
      });
    });
    await flush();
    expect(
      client.getQueryData(
        Discovery.queryOptions.rail({ section: "trending", category: "today" }).queryKey,
      )?.items,
    ).toEqual(items);
    expect(fixture.root.querySelector("#trending-panel")?.closest("[hidden]")).toBeNull();
    expect(fixture.root.querySelector("#trending-panel")?.textContent).toContain(movie.title);
    expect(fixture.root.querySelector("#home-heading")?.closest("[hidden]")).toBeNull();
    expect(fixture.root.querySelector("#trending-panel")?.textContent).toContain(
      "Unable to load trending titles",
    );
    expect(fixture.root.querySelectorAll('[data-nav-id^="retry-"]')).toHaveLength(1);
    const retry = fixture.root.querySelector<HTMLButtonElement>('[data-nav-id="retry-trending"]');
    expect(retry).not.toBeNull();
    fixture.root.querySelector<HTMLElement>('a[data-nav-id="trending-movie-11"]')?.focus();
    fixture.browser.document.dispatchEvent(
      new fixture.browser.KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true }),
    );
    expect(document.activeElement).toBe(retry);
    wire.mockImplementation(
      Object.assign(
        async (input: RequestInfo | URL, init?: RequestInit) =>
          recommendationsResponse(new Request(input, init)),
        {
          preconnect: globalThis.fetch.preconnect,
        },
      ),
    );
    await act(async () => retry?.click());
    await flush();
    expect(fixture.root.querySelector("#trending-panel")?.closest("[hidden]")).toBeNull();
    expect(fixture.root.querySelector("#trending-panel")?.textContent).toContain(movie.title);
    expect(fixture.root.querySelector('[data-nav-id="retry-trending"]')).toBeNull();
  } finally {
    await fixture.dispose();
    wire.mockRestore();
  }
});

test("Movie Retry stays focused through another failure and hands focus to Back on success", async () => {
  const pending = Promise.withResolvers<Response>();
  const wire = spyOn(globalThis, "fetch").mockImplementation(
    Object.assign(() => pending.promise, { preconnect: globalThis.fetch.preconnect }),
  );
  const fixture = await mount("/movies/11");
  try {
    expect(fixture.root.querySelector('[aria-label="Loading movie details"]') !== null).toBe(true);
    expect(fixture.root.querySelectorAll('[aria-busy="true"] [data-nav-id]')).toHaveLength(0);
    expect(fixture.root.querySelectorAll('[aria-busy="true"] li')).toHaveLength(10);
    pending.resolve(new Response("Unavailable", { status: 503 }));
    await flush();
    expect(fixture.root.textContent).toContain("Unable to load movie details");
    const button = fixture.root.querySelector<HTMLButtonElement>(
      '[data-nav-id="retry-movie-details"]',
    );
    expect(button?.textContent).toContain("Try again");
    fixture.root.querySelector<HTMLElement>(":focus")?.blur();
    fixture.browser.document.dispatchEvent(
      new fixture.browser.KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true }),
    );
    expect(document.activeElement).toBe(button);
    fixture.browser.document.dispatchEvent(
      new fixture.browser.KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true }),
    );
    expect(document.activeElement).toBe(button);
    expect(fixture.root.querySelector('[data-nav-id="back-to-films"]') === null).toBe(true);
    expect(wire).toHaveBeenCalledTimes(1);
    const retry = Promise.withResolvers<Response>();
    wire.mockReturnValue(retry.promise);
    await act(async () => button?.click());
    await flush();
    expect(document.activeElement).toBe(button);
    expect(button?.textContent).toContain("Retrying");
    expect(button?.getAttribute("aria-disabled")).toBe("true");
    await act(async () => button?.click());
    expect(wire).toHaveBeenCalledTimes(2);
    retry.resolve(new Response("Unavailable", { status: 503 }));
    await flush();
    expect(fixture.root.textContent).toContain("Unable to load movie details");
    expect(document.activeElement).toBe(button);
    expect(button?.textContent).toContain("Try again");
    expect(button?.getAttribute("aria-disabled")).toBe("false");

    wire.mockImplementation(stubFilm());
    await act(async () => button?.click());
    await flush();
    expect(wire).toHaveBeenCalledTimes(3);
    expect(fixture.root.querySelector("#film-title")?.textContent).toBe(movie.title);
    expect(document.activeElement?.getAttribute("data-nav-id")).toBe("detail-back");
    expect(fixture.root.textContent).not.toContain("Unable to load movie details");
  } finally {
    await fixture.dispose();
    wire.mockRestore();
  }
});

test("movie details request only US availability even when a deep link specifies another region", async () => {
  const regions: string[] = [];
  const wire = spyOn(globalThis, "fetch").mockImplementation(
    stubFilm({ ...detail, film: { ...detail.film, rating: null } }, (region) =>
      regions.push(region),
    ),
  );
  const fixture = await mount("/movies/11?region=GB");
  try {
    await flush();
    expect(fixture.root.textContent).toContain("No user score yet");
    expect(fixture.root.textContent).not.toContain("0.0/10");
    expect(regions).toEqual(["US"]);
    expect(fixture.root.querySelector('[data-nav-row="watch-region"]')).toBeNull();
    expect(fixture.root.querySelector('[data-nav-id="watch-source"]')).toBeNull();
    expect(fixture.root.querySelector("#watch-heading")?.textContent).toBe("Where to watch");
    expect(fixture.root.textContent).not.toContain("Live film metadata and portraits from TMDB.");
  } finally {
    await fixture.dispose();
    wire.mockRestore();
  }
});

test("live Home opens film details through RPC", async () => {
  const browser = new Window({ url: "http://127.0.0.1:3012/" });
  Object.assign(globalThis, {
    window: browser,
    document: browser.document,
    location: browser.location,
  });
  document.head.innerHTML = '<meta name="homescreen-media" content="live">';
  const requests: Request[] = [];
  const wire = spyOn(globalThis, "fetch").mockImplementation(
    Object.assign(
      async (input: RequestInfo | URL, init?: RequestInit) => {
        const request = new Request(input, init);
        requests.push(request);
        return recommendationsResponse(request.clone());
      },
      { preconnect: globalThis.fetch.preconnect },
    ),
  );
  const root = document.createElement("div");
  const rootView = createRoot(root);
  const history = createFileHistory();
  const router = createTvRouter(client, history);
  document.body.append(root);
  try {
    await client.query(Discovery.queryOptions.rail({ section: "trending", category: "today" }));
    await client.query(Discovery.queryOptions.rail({ section: "trailers", category: "popular" }));
    await client.query(Discovery.queryOptions.rail({ section: "popular", category: "streaming" }));
    await client.query(Movie.queryOptions.detail({ id: "11" }));
    await act(async () =>
      rootView.render(
        <QueryClientProvider client={client}>
          <RouterProvider router={router} />
        </QueryClientProvider>,
      ),
    );
    expect(root.querySelector("h1")?.id).toBe("home-heading");
    expect(root.textContent).not.toContain("Live titles from TMDB");
    const link = root.querySelector<HTMLAnchorElement>('[data-nav-id="trending-movie-11"]');
    expect(link).not.toBeNull();
    await act(async () => {
      link?.click();
      await client.query(Movie.queryOptions.detail({ id: "11" }));
    });
    expect(root.querySelector("#film-title")?.textContent).toBe("A live film");
    expect(root.textContent).toContain("Live director");
    expect(root.querySelector("dl")?.textContent).toContain("Original language");
    expect(root.querySelector("dl")?.textContent).toContain("French");
    expect(root.querySelector("dl")?.textContent).toContain("Budget");
    expect(root.querySelector("dl")?.textContent).not.toContain("(USD)");
    expect(root.querySelector("dl")?.textContent).toContain("$200,000,000");
    expect(root.querySelector("dl")?.textContent).toContain("January");
    expect(root.querySelector("dl")?.textContent).not.toContain("2026-01-01");
    expect(root.textContent).toContain("Live actor");
    expect(root.querySelector('[data-nav-id="video-AbCdEfGhI_1"]')?.getAttribute("href")).toBe(
      "https://www.youtube.com/watch?v=AbCdEfGhI_1",
    );
    expect(root.textContent).not.toContain("Check options on TMDB");
    expect(await Promise.all(requests.map((request) => request.json()))).toMatchObject([
      { tag: "TrendingToday", payload: { region: "US" } },
      { tag: "Discovery", payload: { section: "trailers", category: "popular", region: "US" } },
      { tag: "Discovery", payload: { section: "popular", category: "streaming", region: "US" } },
      { tag: "Film", payload: { id: "11", region: "US" } },
      { tag: "Weather", payload: {} },
    ]);
    expect(
      requests.every(
        (request) => !request.headers.has("traceparent") && !request.headers.has("b3"),
      ),
    ).toBe(true);
    expect(
      requests.every(
        (request) =>
          new URL(request.url).origin === "http://127.0.0.1:3012" &&
          request.method === "POST" &&
          new URL(request.url).pathname === "/media/rpc" &&
          !request.headers.has("authorization"),
      ),
    ).toBe(true);
  } finally {
    await act(async () => rootView.unmount());
    history.destroy();
    client.clear();
    wire.mockRestore();
    await browser.happyDOM.close();
  }
});

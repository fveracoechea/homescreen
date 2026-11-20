import { expect, expectTypeOf, spyOn, test } from "bun:test";
import { Window } from "happy-dom";
import { render } from "preact";
import { act } from "preact/test-utils";
import { QueryClient, QueryClientProvider } from "@tanstack/preact-query";
import { App } from "../../App";
import { FileLocationProvider } from "../../lib/file-location";
import { MediaCatalog as LiveMedia, type LiveFilmDetails } from "./main";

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
    originalLanguage: "fr",
    rating: 8,
    votes: 40,
    genres: ["Drama"],
    directors: ["Live director"],
    languages: ["English"],
    cast: [{ id: 1, name: "Live actor", character: "A role", portrait: null }],
    trailers: [{ key: "AbCdEfGhI_1", name: "Live trailer" }],
  },
};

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
    browser,
    async dispose() {
      await act(() => render(null, root));
      client.clear();
      await browser.happyDOM.close();
    },
  };
}

test("typed selectors project observer values without changing validated cache entries", async () => {
  const browser = new Window({ url: "http://127.0.0.1:3012/" });
  Object.assign(globalThis, {
    window: browser,
    document: browser.document,
    location: browser.location,
  });
  const catalog = LiveMedia.catalog({ category: "trending", select: (data) => data.items.length });
  const film = LiveMedia.film({ id: "11", select: (data) => data.film.title });
  client.setQueryData(catalog.queryKey, { source: "live", items: [movie] });
  client.setQueryData(film.queryKey, detail);
  function Selected() {
    const count = LiveMedia.useCatalog({
      category: "trending",
      select: (data) => data.items.length,
    });
    const title = LiveMedia.useFilm({ id: "11", select: (data) => data.film.title });
    expectTypeOf(count.data).toEqualTypeOf<number | undefined>();
    expectTypeOf(title.data).toEqualTypeOf<string | undefined>();
    return (
      <output>
        {count.data}: {title.data}
      </output>
    );
  }
  const root = document.createElement("div");
  document.body.append(root);
  try {
    await act(() =>
      render(
        <QueryClientProvider client={client}>
          <Selected />
        </QueryClientProvider>,
        root,
      ),
    );
    expect(root.textContent).toBe("1: A live film");
    const cachedFilm = client.getQueryData(film.queryKey);
    expectTypeOf(cachedFilm).toEqualTypeOf<LiveFilmDetails | undefined>();
    expect(cachedFilm).toEqual(detail);
    expect(client.getQueryData(catalog.queryKey)).toEqual({ source: "live", items: [movie] });
    expect(catalog.queryKey).toEqual(LiveMedia.catalog({ category: "trending" }).queryKey);
    expect(film.queryKey).toEqual(LiveMedia.film({ id: "11" }).queryKey);
  } finally {
    await act(() => render(null, root));
    client.clear();
    await browser.happyDOM.close();
  }
});

test("failed live refresh hides the retained hero and remote navigation reaches rail retry", async () => {
  const wire = spyOn(globalThis, "fetch").mockImplementation(
    Object.assign(async () => Response.json({ source: "live", items: [discoveryMovie] }), {
      preconnect: globalThis.fetch.preconnect,
    }),
  );
  const fixture = await mount();
  try {
    await flush();
    expect(fixture.root.querySelector("#featured-title")?.textContent).toBe(movie.title);
    wire.mockRejectedValue(new Error("upstream unavailable"));
    await client.refetchQueries({
      queryKey: LiveMedia.discovery({ section: "trending", category: "today" }).queryKey,
    });
    await flush();
    expect(
      client.getQueryData(LiveMedia.discovery({ section: "trending", category: "today" }).queryKey)
        ?.items,
    ).toEqual([discoveryMovie]);
    expect(fixture.root.querySelector("#featured-title") === null).toBe(true);
    expect(fixture.root.textContent).toContain("Trending titles are unavailable");
    fixture.root.querySelector<HTMLElement>(":focus")?.blur();
    fixture.browser.document.dispatchEvent(
      new fixture.browser.KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true }),
    );
    expect(document.activeElement?.getAttribute("data-nav-id")).toBe("retry-trending");
    wire.mockImplementation(
      Object.assign(async () => Response.json({ source: "live", items: [discoveryMovie] }), {
        preconnect: globalThis.fetch.preconnect,
      }),
    );
    await act(() =>
      fixture.root.querySelector<HTMLButtonElement>('[data-nav-id="retry-trending"]')?.click(),
    );
    await flush();
    expect(fixture.root.querySelector("#featured-title")?.textContent).toBe(movie.title);
    expect(fixture.root.querySelector('[data-nav-id="retry-trending"]') === null).toBe(true);
  } finally {
    await fixture.dispose();
    wire.mockRestore();
  }
});

test("live detail pending and error recovery remains remote reachable and retries the movie", async () => {
  const pending = Promise.withResolvers<Response>();
  const wire = spyOn(globalThis, "fetch").mockImplementation(
    Object.assign(() => pending.promise, { preconnect: globalThis.fetch.preconnect }),
  );
  const fixture = await mount("/movies/11");
  try {
    expect(fixture.root.textContent).toContain("Loading live movie details");
    pending.resolve(new Response("Unavailable", { status: 503 }));
    await flush();
    expect(fixture.root.textContent).toContain("Live movie details are unavailable");
    fixture.root.querySelector<HTMLElement>(":focus")?.blur();
    fixture.browser.document.dispatchEvent(
      new fixture.browser.KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true }),
    );
    expect(document.activeElement?.getAttribute("data-nav-id")).toBe("retry-movie-details");
    fixture.browser.document.dispatchEvent(
      new fixture.browser.KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true }),
    );
    expect(document.activeElement?.getAttribute("data-nav-id")).toBe("retry-movie-details");
    expect(fixture.root.querySelector('[data-nav-id="back-to-films"]') === null).toBe(true);
    wire.mockImplementation(
      Object.assign(async () => Response.json(detail), { preconnect: globalThis.fetch.preconnect }),
    );
    await act(() =>
      fixture.root.querySelector<HTMLButtonElement>('[data-nav-id="retry-movie-details"]')?.click(),
    );
    await flush();
    expect(fixture.root.querySelector("#film-title")?.textContent).toBe(movie.title);
    expect(fixture.root.textContent).not.toContain("Live movie details are unavailable");
  } finally {
    await fixture.dispose();
    wire.mockRestore();
  }
});

test("movie details request only US availability even when a deep link specifies another region", async () => {
  const regions: (string | null)[] = [];
  const wire = spyOn(globalThis, "fetch").mockImplementation(
    Object.assign(
      async (input: RequestInfo | URL) => {
        const request = new Request(input);
        regions.push(new URL(request.url).searchParams.get("region"));
        return Response.json({ ...detail, film: { ...detail.film, rating: null } });
      },
      { preconnect: globalThis.fetch.preconnect },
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

test("live Home and film routes use inferred RPC reads without browser credentials", async () => {
  const browser = new Window({ url: "http://127.0.0.1:3012/" });
  Object.assign(globalThis, {
    window: browser,
    document: browser.document,
    location: browser.location,
  });
  document.head.innerHTML = '<meta name="homescreen-media" content="live">';
  const requests: Request[] = [];
  const credentials: (RequestCredentials | undefined)[] = [];
  const wire = spyOn(globalThis, "fetch").mockImplementation(
    Object.assign(
      async (input: RequestInfo | URL, init?: RequestInit) => {
        const request = new Request(input, init);
        requests.push(request);
        credentials.push(init?.credentials);
        return Response.json(
          new URL(request.url).pathname.endsWith("/11")
            ? detail
            : { source: "live", items: [discoveryMovie] },
        );
      },
      { preconnect: globalThis.fetch.preconnect },
    ),
  );
  const root = document.createElement("div");
  document.body.append(root);
  try {
    await client.fetchQuery(LiveMedia.discovery({ section: "trending", category: "today" }));
    await client.fetchQuery(LiveMedia.discovery({ section: "trailers", category: "popular" }));
    await client.fetchQuery(LiveMedia.discovery({ section: "popular", category: "streaming" }));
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
    expect(root.querySelector("h1")?.textContent).toBe("A live film");
    expect(root.textContent).not.toContain("Live titles from TMDB");
    const link = root.querySelector<HTMLAnchorElement>('[data-nav-id="trending-movie-11"]');
    expect(link).not.toBeNull();
    await act(async () => {
      link?.click();
      await client.fetchQuery(LiveMedia.film({ id: "11" }));
    });
    expect(root.querySelector("#film-title")?.textContent).toBe("A live film");
    expect(root.textContent).toContain("Live director");
    expect(root.querySelector("dl")?.textContent).toContain("Original language");
    expect(root.querySelector("dl")?.textContent).toContain("French");
    expect(root.querySelector("dl")?.textContent).toContain("Budget (USD)");
    expect(root.querySelector("dl")?.textContent).toContain("$200,000,000");
    expect(root.querySelector("dl")?.textContent).toContain("January");
    expect(root.querySelector("dl")?.textContent).not.toContain("2026-01-01");
    expect(root.textContent).toContain("Live actor");
    expect(root.querySelector('[data-nav-id="video-AbCdEfGhI_1"]')?.getAttribute("href")).toBe(
      "https://www.youtube.com/watch?v=AbCdEfGhI_1",
    );
    expect(root.textContent).not.toContain("Check options on TMDB");
    expect(requests.length).toBe(4);
    expect(
      requests.every(
        (request) =>
          new URL(request.url).origin === "http://127.0.0.1:3012" &&
          request.method === "GET" &&
          !request.headers.has("authorization"),
      ),
    ).toBe(true);
    expect(credentials).toEqual(["omit", "omit", "omit", "omit"]);
  } finally {
    await act(() => render(null, root));
    client.clear();
    wire.mockRestore();
    await browser.happyDOM.close();
  }
});

test("unconfigured previews never enable live reads and invalid wire responses reject without caching", async () => {
  const browser = new Window({ url: "http://127.0.0.1:3012/" });
  Object.assign(globalThis, {
    window: browser,
    document: browser.document,
    location: browser.location,
  });
  const wire = spyOn(globalThis, "fetch").mockResolvedValue(
    Response.json({ source: "live", items: [{ id: "bad" }] }),
  );
  try {
    expect(LiveMedia.catalog({ category: "trending" }).enabled).toBe(false);
    expect(wire).not.toHaveBeenCalled();
    expect(
      await client
        .fetchQuery(LiveMedia.catalog({ category: "trending" }))
        .catch((error: unknown) => error),
    ).toBeInstanceOf(Error);
    expect(
      await client.fetchQuery(LiveMedia.film({ id: "../secret" })).catch((error: unknown) => error),
    ).toBeInstanceOf(Error);
  } finally {
    client.clear();
    wire.mockRestore();
    await browser.happyDOM.close();
  }
});

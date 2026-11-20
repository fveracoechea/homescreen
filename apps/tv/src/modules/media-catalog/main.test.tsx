import { expect, spyOn, test } from "bun:test";
import { Window } from "happy-dom";
import { render } from "preact";
import { act } from "preact/test-utils";
import { QueryClient, QueryClientProvider } from "@tanstack/preact-query";
import { App } from "../../App";
import { FileLocationProvider } from "../../lib/file-location";
import { MediaCatalog as LiveMedia } from "./main";

const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });

const movie = {
  id: 11,
  title: "A live film",
  overview: "Current movie metadata.",
  year: "2026",
  artwork: null,
  poster: null,
};
const detail = {
  source: "live",
  region: "US",
  availability: null,
  film: {
    ...movie,
    runtime: 120,
    status: "Released",
    tagline: "",
    releaseDate: "2026-01-01",
    rating: 8,
    votes: 40,
    genres: ["Drama"],
    directors: ["Live director"],
    languages: ["English"],
    cast: [{ id: 1, name: "Live actor", character: "A role", portrait: null }],
    trailers: [{ key: "AbCdEfGhI_1", name: "Live trailer" }],
  },
};

test("live Home and film routes use inferred RPC reads without browser credentials and retain offline collections", async () => {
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
            : { source: "live", items: [movie] },
        );
      },
      { preconnect: globalThis.fetch.preconnect },
    ),
  );
  const root = document.createElement("div");
  document.body.append(root);
  try {
    await client.fetchQuery(LiveMedia.catalog({ category: "trending" }));
    await client.fetchQuery(LiveMedia.catalog({ category: "popular" }));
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
    expect(root.textContent).toContain("other collections below remain offline previews");
    const link = root.querySelector<HTMLAnchorElement>('[data-nav-id="trending-movie-11"]');
    expect(link).not.toBeNull();
    await act(async () => {
      link?.click();
      await client.fetchQuery(LiveMedia.film({ id: "11" }));
    });
    expect(root.querySelector("#film-title")?.textContent).toBe("A live film");
    expect(root.textContent).toContain("Live director");
    expect(root.textContent).toContain("Live actor");
    expect(root.querySelector('[data-nav-id="video-AbCdEfGhI_1"]')?.getAttribute("href")).toBe(
      "https://www.youtube.com/watch?v=AbCdEfGhI_1",
    );
    expect(root.textContent).toContain("Live listings.");
    expect(requests.length).toBe(3);
    expect(
      requests.every(
        (request) =>
          new URL(request.url).origin === "http://127.0.0.1:3012" &&
          request.method === "GET" &&
          !request.headers.has("authorization"),
      ),
    ).toBe(true);
    expect(credentials).toEqual(["omit", "omit", "omit"]);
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

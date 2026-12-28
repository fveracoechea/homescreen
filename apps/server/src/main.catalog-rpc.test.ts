import { afterEach, beforeEach, expect, mock, spyOn, test } from "bun:test";
import { DateTime, Effect, Layer } from "effect";
import { TestClock } from "effect/testing";
import { getResponse, type HttpHandler } from "msw";
import { http, HttpResponse } from "msw/http";
import { EffectTest } from "./lib/effect-test";
import { mediaHttp, mediaWebHandler, readRpcSuccess } from "./media-http.test-helper";

const request = mediaHttp({ token: "catalog-test-token" });
const upstream: HttpHandler[] = [];
const trendingUrl = "https://api.themoviedb.org/3/trending/movie/week";
const popularUrl = "https://api.themoviedb.org/3/movie/popular";

beforeEach(() => {
  spyOn(globalThis, "fetch").mockImplementation(
    Object.assign(
      async (input: string | URL | Request, init?: RequestInit) => {
        const request =
          input instanceof Request ? new Request(input, init) : new Request(String(input), init);
        const response = await getResponse(upstream, request);
        if (!response) throw new Error("Unhandled upstream request");
        return response;
      },
      { preconnect: globalThis.fetch.preconnect },
    ),
  );
});

afterEach(() => {
  upstream.length = 0;
  mock.restore();
});

function catalog(payload: unknown, tag = "Catalog") {
  return request("/media/rpc", {
    method: "POST",
    headers: { "content-type": "application/json", origin: "null" },
    body: JSON.stringify({ _tag: "Request", id: 0, tag, payload, headers: [] }),
  });
}

test("Explore filters and orders all TV search matches before taking 24 titles", async () => {
  upstream.push(
    http.get("https://api.themoviedb.org/3/search/tv", ({ request }) => {
      const params = new URL(request.url).searchParams;
      expect(params.get("query")).toBe("Night");
      const start = params.get("page") === "1" ? 1 : 21;
      return HttpResponse.json({
        total_pages: 2,
        total_results: 28,
        results: Array.from({ length: start === 1 ? 20 : 8 }, (_, i) => {
          const id = start + i;
          return {
            id,
            name: `Night ${id}`,
            first_air_date: `2020-01-${String(id).padStart(2, "0")}`,
            genre_ids: [id === 28 ? 35 : 18],
            vote_average: 8.25,
            vote_count: 1,
            adult: id === 27,
          };
        }),
      });
    }),
  );
  const filters = { query: "Night", kind: "tv", genre: 18, sort: "newest" };
  const response = await catalog({ ...filters, page: 1 }, "Explore");
  const page = await readRpcSuccess(response);
  expect(page).toHaveProperty("total", 26);
  expect(page).toHaveProperty("items.length", 24);
  expect(page).toHaveProperty("items.0.title", "Night 26");
  expect(page).toHaveProperty("items.0.rating", 8.25);
  expect(page).toHaveProperty("items.23.title", "Night 3");
  expect(page).not.toHaveProperty("remaining");
  const second = await readRpcSuccess(await catalog({ ...filters, page: 2 }, "Explore"));
  expect(second).toHaveProperty("items.length", 2);
  expect(second).toHaveProperty("items.0.title", "Night 2");
  expect(second).toHaveProperty("items.1.title", "Night 1");
});

test("Explore carries a movie genre and release ordering across upstream page boundaries", async () => {
  const reads: number[] = [];
  upstream.push(
    http.get("https://api.themoviedb.org/3/discover/movie", ({ request }) => {
      const params = new URL(request.url).searchParams;
      expect(params.get("sort_by")).toBe("primary_release_date.desc");
      expect(params.get("with_genres")).toBe("28");
      const page = Number(params.get("page"));
      reads.push(page);
      return HttpResponse.json({
        total_pages: 3,
        total_results: 43,
        results: Array.from({ length: page === 3 ? 3 : 20 }, (_, i) => ({
          id: 20 * (page - 1) + i + 1,
          title: "Action",
          release_date: "2020-01-01",
          poster_path: "/cover.jpg",
        })),
      });
    }),
  );
  const filters = { kind: "movie", query: "", genre: 28, sort: "newest" };
  const first = await readRpcSuccess(await catalog({ ...filters, page: 1 }, "Explore"));
  expect(first).toHaveProperty("items.23.id", 24);
  const second = await readRpcSuccess(await catalog({ ...filters, page: 2 }, "Explore"));
  expect(second).toHaveProperty("items.0.id", 25);
  expect(second).toHaveProperty("items.length", 19);
  expect(reads).toEqual([1, 2, 1, 2, 3]);
  expect((await catalog({ ...filters, page: 4 }, "Explore")).status).toBe(400);
  expect((await catalog({ ...filters, kind: "tv", page: 1 }, "Explore")).status).toBe(400);
});

test("Explore fills the first page when TMDB repeats a movie across pages", async () => {
  upstream.push(
    http.get("https://api.themoviedb.org/3/discover/movie", ({ request }) => {
      const first = new URL(request.url).searchParams.get("page") === "1";
      return HttpResponse.json({
        total_pages: 2,
        total_results: 25,
        results: Array.from({ length: first ? 20 : 5 }, (_, i) => ({
          id: (first ? 1 : 20) + i,
          title: "Movie",
          release_date: "2020-01-01",
          poster_path: "/cover.jpg",
        })),
      });
    }),
  );
  const result = await readRpcSuccess(
    await catalog({ kind: "movie", query: "", genre: 0, sort: "popularity", page: 1 }, "Explore"),
  );
  expect(result).toHaveProperty("items.23.id", 24);
  expect(result).toHaveProperty("total", 24);
});

test.each([
  { kind: "movie", query: "" },
  { kind: "tv", query: "" },
  { kind: "movie", query: "Title" },
  { kind: "tv", query: "Title" },
])(
  "Explore only returns released titles for $kind with query '$query'",
  async ({ kind, query }) => {
    const today = "2026-01-01";
    const dateField = kind === "movie" ? "release_date" : "first_air_date";
    const titleField = kind === "movie" ? "title" : "name";
    const mode = query ? "search" : "discover";
    upstream.push(
      http.get(`https://api.themoviedb.org/3/${mode}/${kind}`, ({ request }) => {
        const params = new URL(request.url).searchParams;
        const cutoff = kind === "movie" ? "primary_release_date.lte" : "first_air_date.lte";
        expect(params.get(cutoff)).toBe(query ? null : today);
        const dates = ["2020-01-01", today, "9999-12-31", undefined, "", "2020-02-30"];
        return HttpResponse.json({
          total_pages: 1,
          total_results: dates.length,
          results: dates.map((date, index) => ({
            id: index + 1,
            [titleField]: `Title ${index + 1}`,
            [dateField]: date,
            poster_path: "/cover.jpg",
          })),
        });
      }),
    );
    const { call, dispose } = mediaWebHandler({ token: "catalog-test-token" });
    try {
      const response = await EffectTest.run({
        layer: Layer.empty,
        effect: Effect.gen(function* () {
          yield* TestClock.setTime(DateTime.toEpochMillis(DateTime.makeUnsafe(today)));
          return yield* call({
            tag: "Explore",
            payload: { kind, query, genre: 0, sort: "popularity", page: 1 },
          });
        }),
      });
      const result = await readRpcSuccess(response);
      expect(result).toHaveProperty("total", 2);
      expect(result).toHaveProperty("items.length", 2);
      expect(result).toHaveProperty("items.0.id", 1);
      expect(result).toHaveProperty("items.1.id", 2);
    } finally {
      await dispose();
    }
  },
);

test.each(["", "Title"])(
  "Explore requires a poster or an audience score for query '%s'",
  async (query) => {
    const items = [
      { id: 1, poster_path: "/cover.jpg", vote_average: 0, vote_count: 0 },
      { id: 2, vote_average: 0, vote_count: 1 },
      { id: 3, vote_average: 8, vote_count: 1 },
      { id: 4, backdrop_path: "/backdrop.jpg", vote_average: 0, vote_count: 0 },
      { id: 5, poster_path: "", vote_average: 8, vote_count: 0 },
      { id: 6, poster_path: "/cover.jpg" },
      { id: 7, vote_count: 1 },
    ];
    const mode = query ? "search" : "discover";
    upstream.push(
      http.get(`https://api.themoviedb.org/3/${mode}/movie`, () =>
        HttpResponse.json({
          total_pages: 1,
          total_results: items.length,
          results: items.map((item) => ({
            title: `Title ${item.id}`,
            release_date: "2020-01-01",
            ...item,
          })),
        }),
      ),
    );
    const result = await readRpcSuccess(
      await catalog({ kind: "movie", query, genre: 0, sort: "popularity", page: 1 }, "Explore"),
    );
    expect(result).toHaveProperty("total", 4);
    expect(result).toHaveProperty("items.length", 4);
    expect(result).toHaveProperty("items.0.id", 1);
    expect(result).not.toHaveProperty("items.0.rating");
    expect(result).toHaveProperty("items.1.id", 2);
    expect(result).toHaveProperty("items.1.rating", 0);
    expect(result).toHaveProperty("items.2.id", 3);
    expect(result).toHaveProperty("items.2.rating", 8);
    expect(result).toHaveProperty("items.3.id", 6);
  },
);

test("Catalog defaults to twenty non-adult weekly trending movies", async () => {
  upstream.push(
    http.get(trendingUrl, ({ request }) => {
      expect(new URL(request.url).searchParams.get("language")).toBe("en-US");
      return HttpResponse.json({
        results: [
          { id: 99, title: "Adult", adult: true },
          { id: 1, title: "Trending", release_date: "2025-08-01", poster_path: "/cover.jpg" },
          ...Array.from({ length: 20 }, (_, index) => ({ id: index + 2, title: "Other" })),
        ],
      });
    }),
  );
  const response = await catalog({});
  expect(response.status).toBe(200);
  expect(response.headers.get("cache-control")).toBe("no-store");
  const cards = await readRpcSuccess(response);
  expect(cards).toHaveProperty("items.length", 20);
  expect(cards).toHaveProperty("items.0", {
    id: 1,
    title: "Trending",
    overview: "",
    year: "2025",
    artwork: null,
    poster: "https://image.tmdb.org/t/p/w500/cover.jpg",
  });
});

test.each([{ category: "today" }, { category: null }, { api_key: "private-key" }])(
  "Catalog rejects invalid or unexpected input: %j",
  async (payload) => {
    let requested = false;
    upstream.push(
      http.get(trendingUrl, () => {
        requested = true;
        return HttpResponse.json({ results: [] });
      }),
    );
    const response = await catalog(payload);
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: "Invalid RPC request" });
    expect(requested).toBe(false);
  },
);

test("Popular Catalog hides upstream failures and reads fresh data on the next request", async () => {
  upstream.push(
    http.get(popularUrl, () => new HttpResponse("private-upstream-body", { status: 503 })),
  );
  const failed = await catalog({ category: "popular" });
  expect(failed.status).toBe(200);
  expect(await failed.json()).toEqual([
    {
      _tag: "Exit",
      requestId: 0,
      exit: { _tag: "Failure", cause: [{ _tag: "Fail", error: { _tag: "MediaUnavailable" } }] },
    },
  ]);

  upstream.unshift(
    http.get(popularUrl, ({ request }) => {
      const query = new URL(request.url).searchParams;
      expect(query.get("language")).toBe("en-US");
      expect(query.get("page")).toBe("1");
      return HttpResponse.json({ results: [{ id: 11, title: "Popular", vote_average: 7.5 }] });
    }),
  );
  const response = await catalog({ category: "popular" });
  expect(response.status).toBe(200);
  expect(await response.json()).toEqual([
    {
      _tag: "Exit",
      requestId: 0,
      exit: {
        _tag: "Success",
        value: {
          source: "live",
          items: [
            { id: 11, title: "Popular", overview: "", year: "", artwork: null, poster: null },
          ],
        },
      },
    },
  ]);
});

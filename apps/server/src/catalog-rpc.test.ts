import { afterEach, beforeEach, expect, mock, spyOn, test } from "bun:test";
import { getResponse, type HttpHandler } from "msw";
import { http, HttpResponse } from "msw/http";
import { mediaHttp, readRpcSuccess } from "./media-http.test-helper";

Bun.env.TMDB_API_ACCESS_TOKEN = "catalog-test-token";
const request = mediaHttp();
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

function catalog(payload: unknown) {
  return request("/media/rpc", {
    method: "POST",
    headers: { "content-type": "application/json", origin: "null" },
    body: JSON.stringify({ _tag: "Request", id: 0, tag: "Catalog", payload, headers: [] }),
  });
}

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

import { afterEach, beforeEach, expect, mock, spyOn, test } from "bun:test";
import { getResponse, type HttpHandler } from "msw";
import { http, HttpResponse } from "msw/http";
import { mediaHttp } from "./media-http.test-helper";

const fetchHttp = globalThis.fetch;
const sendHttp = mediaHttp({ token: "rpc-test-token" });
const upstream: HttpHandler[] = [];
const trendingUrl = "https://api.themoviedb.org/3/trending/all/day";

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
      { preconnect: fetchHttp.preconnect },
    ),
  );
});

afterEach(() => {
  upstream.length = 0;
  mock.restore();
});

function post(payload: unknown = {}, signal?: AbortSignal) {
  return sendHttp("/media/rpc", {
    method: "POST",
    headers: { "content-type": "application/json", origin: "null" },
    body: JSON.stringify({ _tag: "Request", id: 0, tag: "TrendingToday", payload, headers: [] }),
    signal: signal ?? null,
  });
}

test("Trending Today returns a mixed-media rail over RPC", async () => {
  const expected = {
    source: "live",
    items: [
      {
        id: 1,
        title: "Film",
        rating: 7.1,
        overview: "",
        year: "",
        artwork: null,
        poster: null,
        kind: "movie",
        trailer: null,
      },
      {
        id: 2,
        title: "Series",
        overview: "",
        year: "2026",
        artwork: null,
        poster: "https://image.tmdb.org/t/p/w500/cover.png",
        kind: "tv",
        trailer: null,
      },
    ],
  };
  upstream.push(
    http.get(trendingUrl, ({ request }) => {
      expect(new URL(request.url).searchParams.get("language")).toBe("en-US");
      expect(request.headers.get("authorization")).toBe("Bearer rpc-test-token");
      return HttpResponse.json({
        results: [
          { id: 1, title: "Film", vote_average: 7.1, poster_path: null, media_type: "movie" },
          {
            id: 2,
            name: "Series",
            first_air_date: "2026-01-01",
            poster_path: "/cover.png",
            media_type: "tv",
          },
          { id: 3, name: "Person", media_type: "person" },
          { id: 4, title: "Adult", media_type: "movie", adult: true },
        ],
        newly_added_field: true,
      });
    }),
  );
  const response = await post({ region: "GB" });
  expect(response.status).toBe(200);
  expect(await response.json()).toEqual([
    { _tag: "Exit", requestId: 0, exit: { _tag: "Success", value: expected } },
  ]);
});

test.each([
  { region: "XX-secret" },
  { region: "US", api_key: "sentinel-secret" },
  { region: null },
])("rejects an invalid RPC payload before requesting TMDB: %j", async (payload) => {
  let calls = 0;
  upstream.push(
    http.get(trendingUrl, () => {
      calls += 1;
      return HttpResponse.json({ results: [] });
    }),
  );
  const response = await post(payload);
  expect(response.status).toBe(400);
  expect(await response.json()).toEqual({ error: "Invalid RPC request" });
  expect(calls).toBe(0);
});

test.each([
  { page: 1.5, results: [] },
  { results: [{ id: 1, media_type: "movie", title: "Film", vote_count: 3.5 }] },
  { results: [{ id: 1, media_type: "movie", title: "Film", genre_ids: [9007199254740992] }] },
  { results: [{ id: 1, media_type: "movie", title: "Film", poster_path: { private: "secret" } }] },
  { results: [{ id: 1, media_type: "movie", title: "x".repeat(501) }] },
  {},
])("fails closed for invalid upstream data (case %#)", async (payload) => {
  upstream.push(http.get(trendingUrl, () => HttpResponse.json(payload)));
  const response = await post();
  expect(response.status).toBe(200);
  expect(response.headers.get("homescreen-media-recovery")).toBeNull();
  expect(await response.json()).toEqual([
    {
      _tag: "Exit",
      requestId: 0,
      exit: { _tag: "Failure", cause: [{ _tag: "Fail", error: { _tag: "MediaUnavailable" } }] },
    },
  ]);
});

test("disconnecting RPC aborts the TMDB request", async () => {
  const arrived = Promise.withResolvers<void>();
  const cancelled = Promise.withResolvers<void>();
  upstream.push(
    http.get(trendingUrl, ({ request }) => {
      request.signal.addEventListener("abort", () => cancelled.resolve(), { once: true });
      arrived.resolve();
      return cancelled.promise.then(() => HttpResponse.json({ results: [] }));
    }),
  );
  const controller = new AbortController();
  const pending = post({}, controller.signal).catch((error: unknown) => error);
  try {
    await arrived.promise;
    controller.abort();
    expect(await pending).toHaveProperty("name", "AbortError");
    await cancelled.promise;
  } finally {
    controller.abort();
    cancelled.resolve();
  }
}, 2000);

test("fixed-file preflight allows JSON posts but not credentials or arbitrary headers", async () => {
  const response = await sendHttp("/media/rpc", {
    method: "OPTIONS",
    headers: {
      origin: "null",
      "access-control-request-method": "POST",
      "access-control-request-headers": "content-type",
    },
  });
  expect(response.status).toBe(204);
  expect(response.headers.get("access-control-allow-origin")).toBe("*");
  expect(response.headers.get("access-control-allow-methods")).toContain("POST");
  expect(response.headers.get("access-control-allow-headers")).toBe("content-type");
  expect(response.headers.has("access-control-allow-credentials")).toBe(false);
  expect(response.headers.get("cache-control")).toBe("no-store");
  expect(response.headers.get("x-content-type-options")).toBe("nosniff");
});

test.each([
  "/media/catalog",
  "/media/discovery?section=trending&category=today",
  "/media/movies/11",
  "/media/tv/22",
  "/media/weather",
])("does not serve the retired GET %s", async (path) => {
  const response = await sendHttp(path);
  expect(response.status).toBe(404);
});

test.each(["length", "stream"])(
  "rejects oversized JSON bodies with fixed-file headers (%s)",
  async (form) => {
    const bytes = new TextEncoder().encode("x".repeat(4097));
    const response = await sendHttp("/media/rpc", {
      method: "POST",
      headers: { origin: "null", "content-type": "application/json" },
      body:
        form === "length"
          ? bytes
          : new ReadableStream({
              start(controller) {
                controller.enqueue(bytes.subarray(0, 4096));
                controller.enqueue(bytes.subarray(4096));
                controller.close();
              },
            }),
    });
    expect(response.status).toBe(413);
    expect(await response.json()).toEqual({ error: "RPC body is too large" });
    expect(response.headers.get("access-control-allow-origin")).toBe("*");
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(response.headers.get("x-content-type-options")).toBe("nosniff");
  },
);

test("access logs and RPC errors omit query strings, credentials and upstream details", async () => {
  const log = spyOn(console, "log").mockImplementation(() => {});
  let calls = 0;
  upstream.push(
    http.get(trendingUrl, () => {
      calls += 1;
      return new HttpResponse("private-upstream-body", { status: 503 });
    }),
  );
  const response = await sendHttp("/media/rpc?secret=private-query#private-fragment", {
    method: "POST",
    headers: { "content-type": "application/json", origin: "null" },
    body: JSON.stringify({
      _tag: "Request",
      id: 0,
      tag: "TrendingToday",
      payload: {},
      headers: [],
    }),
  });
  expect(response.status).toBe(200);
  const text = await response.text();
  expect(text).toContain("MediaUnavailable");
  expect(response.headers.get("homescreen-media-recovery")).toBe("retry");
  expect(response.headers.get("access-control-expose-headers")).toBe("homescreen-media-recovery");
  expect(response.headers.get("access-control-allow-origin")).toBe("*");
  expect(response.headers.get("cache-control")).toBe("no-store");
  expect(response.headers.get("x-content-type-options")).toBe("nosniff");
  const logs = log.mock.calls.flat().join(" ");
  expect(logs).toContain("POST /media/rpc");
  for (const secret of [
    "private-query",
    "private-fragment",
    "private-upstream-body",
    trendingUrl,
    "rpc-test-token",
  ]) {
    expect(text).not.toContain(secret);
    expect(logs).not.toContain(secret);
  }
  expect(calls).toBe(1);
  upstream.unshift(http.get(trendingUrl, () => HttpResponse.json({ results: [] })));
  const next = await post();
  expect(await next.json()).toEqual([
    { _tag: "Exit", requestId: 0, exit: { _tag: "Success", value: { source: "live", items: [] } } },
  ]);
});

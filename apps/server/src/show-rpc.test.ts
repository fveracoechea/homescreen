import { afterAll, afterEach, beforeEach, expect, mock, spyOn, test } from "bun:test";
import { getResponse, type HttpHandler } from "msw";
import { http, HttpResponse } from "msw/http";

Bun.env.TMDB_API_ACCESS_TOKEN = "show-rpc-test-token";
const { mediaApp } = await import("./main");
const fetchHttp = globalThis.fetch;
const server = Bun.serve({ hostname: "127.0.0.1", port: 0, fetch: mediaApp.fetch });
const upstream: HttpHandler[] = [];
const showUrl = "https://api.themoviedb.org/3/tv/22";

beforeEach(() => {
  spyOn(globalThis, "fetch").mockImplementation(
    Object.assign(
      async (input: string | URL | Request, init?: RequestInit) => {
        const request =
          input instanceof Request ? new Request(input, init) : new Request(String(input), init);
        const response = await getResponse(upstream, request);
        if (!response) throw new Error("Unexpected upstream request");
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

afterAll(() => server.stop(true));

function sendHttp(path: string, init?: RequestInit) {
  // @effect-diagnostics-next-line globalFetch:off
  return fetchHttp(new URL(path, server.url), init);
}

function post(payload: unknown, signal?: AbortSignal) {
  return sendHttp("/media/rpc", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ _tag: "Request", id: 0, tag: "Show", payload, headers: [] }),
    signal: signal ?? null,
  });
}

function mockShow() {
  upstream.push(
    http.get(showUrl, ({ request }) => {
      expect(new URL(request.url).searchParams.get("language")).toBe("en-US");
      expect(request.headers.get("authorization")).toBe("Bearer show-rpc-test-token");
      return HttpResponse.json({
        id: 22,
        name: "Series",
        first_air_date: null,
        last_episode_to_air: { id: 21, production_code: null },
        episode_run_time: [45],
        seasons: [{ id: 101, season_number: 1, air_date: null }],
      });
    }),
    http.get(`${showUrl}/aggregate_credits`, () =>
      HttpResponse.json({
        cast: [{ id: 2, name: "Actor", roles: [{ character: "One" }, { character: "Two" }] }],
      }),
    ),
    http.get(`${showUrl}/videos`, () =>
      HttpResponse.json({
        results: [{ site: "YouTube", type: "Trailer", official: true, key: "AbCdEfGhI_1" }],
      }),
    ),
    http.get(`${showUrl}/watch/providers`, () =>
      HttpResponse.json({
        results: {
          GB: {
            link: "https://www.themoviedb.org/tv/22/watch",
            flatrate: [{ provider_id: 8, provider_name: "Stream", logo_path: null }],
          },
        },
      }),
    ),
    http.get(`${showUrl}/content_ratings`, () =>
      HttpResponse.json({
        results: [
          { iso_3166_1: "GB", rating: "15" },
          { iso_3166_1: "US", rating: " TV-14 " },
        ],
      }),
    ),
  );
}

test("Show RPC preserves the legacy regional details, aggregate credits and US certification", async () => {
  mockShow();
  const legacy = await sendHttp("/media/tv/22?region=GB");
  expect(legacy.status).toBe(200);
  const value: unknown = await legacy.json();
  expect(value).toMatchObject({
    region: "GB",
    availability: { flatrate: [{ id: 8, name: "Stream", logo: null }] },
    show: {
      id: 22,
      firstAirDate: "",
      runtimes: [45],
      certification: "TV-14",
      cast: [{ id: 2, name: "Actor", character: "One / Two", portrait: null }],
      trailers: [{ key: "AbCdEfGhI_1" }],
      seasonSummaries: [{ id: 101, airDate: null }],
    },
  });
  const response = await post({ id: 22, region: "GB" });
  expect(response.status).toBe(200);
  expect(await response.json()).toEqual([
    { _tag: "Exit", requestId: 0, exit: { _tag: "Success", value } },
  ]);
});

test("Show RPC maps a missing series to MediaNotFound even when its related resources are gone", async () => {
  upstream.push(
    http.get(showUrl, async () => {
      await Bun.sleep(30);
      return HttpResponse.json({ private: "show-details" }, { status: 404 });
    }),
    http.get(`${showUrl}*`, ({ request }) =>
      Response.json({ upstream: request.url }, { status: 404 }),
    ),
  );
  const response = await post({ id: 22 });
  expect(response.status).toBe(200);
  expect(await response.json()).toEqual([
    {
      _tag: "Exit",
      requestId: 0,
      exit: {
        _tag: "Failure",
        cause: [{ _tag: "Fail", error: { _tag: "MediaNotFound", id: 22 } }],
      },
    },
  ]);
});

test("shows still load without ratings and default to US watch availability", async () => {
  upstream.push(
    http.get(`${showUrl}/content_ratings`, () => new HttpResponse(null, { status: 503 })),
  );
  mockShow();
  const response = await post({ id: 22 });
  expect(response.status).toBe(200);
  expect(await response.json()).toMatchObject([
    {
      exit: {
        _tag: "Success",
        value: { region: "US", availability: null, show: { certification: null } },
      },
    },
  ]);
});

test.each([
  {},
  { id: 0 },
  { id: 2.2 },
  { id: 1000000000 },
  { id: "22" },
  { id: 22, region: "XX" },
  { id: 22, api_key: "private" },
])("rejects invalid Show requests without calling TMDB: %j", async (payload) => {
  const wire = spyOn(globalThis, "fetch");
  const response = await post(payload);
  expect(response.status).toBe(400);
  expect(await response.json()).toEqual({ error: "Invalid RPC request" });
  expect(wire).not.toHaveBeenCalled();
});

test.each([
  ["upstream status", new HttpResponse("private body", { status: 404 })],
  ["invalid shape", HttpResponse.json({ results: { private: "body" } })],
])("redacts failed required related reads: %s", async (_scenario, videos) => {
  let calls = 0;
  upstream.push(
    http.get(`${showUrl}/videos`, () => {
      calls += 1;
      return videos;
    }),
  );
  mockShow();
  const response = await post({ id: 22, region: "GB" });
  expect(response.status).toBe(200);
  expect(await response.json()).toEqual([
    {
      _tag: "Exit",
      requestId: 0,
      exit: { _tag: "Failure", cause: [{ _tag: "Fail", error: { _tag: "MediaUnavailable" } }] },
    },
  ]);
  expect(calls).toBe(1);
});

test("disconnecting Show aborts in-flight details and related TMDB reads", async () => {
  const arrived = [Promise.withResolvers<void>(), Promise.withResolvers<void>()] as const;
  const cancelled = [Promise.withResolvers<void>(), Promise.withResolvers<void>()] as const;
  function waitForAbort(start: (typeof arrived)[number], end: (typeof cancelled)[number]) {
    return ({ request }: { request: Request }) => {
      request.signal.addEventListener("abort", () => end.resolve(), { once: true });
      start.resolve();
      return end.promise.then(() => HttpResponse.json({}));
    };
  }

  const [showArrived, videosArrived] = arrived;
  const [showCancelled, videosCancelled] = cancelled;
  upstream.push(
    http.get(showUrl, waitForAbort(showArrived, showCancelled)),
    http.get(`${showUrl}/videos`, waitForAbort(videosArrived, videosCancelled)),
  );
  mockShow();
  const controller = new AbortController();
  const pending = post({ id: 22 }, controller.signal).catch((error: unknown) => error);
  try {
    await Promise.all(arrived.map(({ promise }) => promise));
    controller.abort();
    expect(await pending).toHaveProperty("name", "AbortError");
    await Promise.all(cancelled.map(({ promise }) => promise));
  } finally {
    controller.abort();
    for (const { resolve } of cancelled) resolve();
  }
}, 2000);

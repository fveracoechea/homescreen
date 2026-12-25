import { afterEach, beforeEach, expect, mock, spyOn, test } from "bun:test";
import { Logger } from "effect";
import { getResponse, type HttpHandler } from "msw";
import { http, HttpResponse } from "msw/http";
import { mediaHttp, readRpcSuccess } from "./media-http.test-helper";

const fetchHttp = globalThis.fetch;
const diagnostics: unknown[] = [];
const sendHttp = mediaHttp({
  token: "show-rpc-test-token",
  logger: Logger.make(({ logLevel, message }) => {
    if (logLevel === "Warn" || logLevel === "Error") diagnostics.push(message);
  }),
});
const upstream: HttpHandler[] = [];
const showUrl = "https://api.themoviedb.org/3/tv/22";
const sample = {
  id: 22,
  name: "Series",
  first_air_date: null,
  last_episode_to_air: { id: 21, production_code: null },
  episode_run_time: [45],
  seasons: [{ id: 101, season_number: 1, air_date: null }],
};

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
  diagnostics.length = 0;
  mock.restore();
});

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
      return HttpResponse.json(sample);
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

test("Show RPC combines regional details, aggregate credits and US certification", async () => {
  mockShow();
  const response = await post({ id: 22, region: "GB" });
  expect(response.status).toBe(200);
  const value = await readRpcSuccess(response);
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
});

test.each([
  [404, { _tag: "MediaNotFound", id: 22 }, []],
  [
    200,
    { _tag: "MediaUnavailable" },
    [["Show unavailable", { reason: "provider-rejection", status: 503 }]],
  ],
] as const)(
  "Show RPC maps credits failing before primary status %i",
  async (status, error, expectedLogs) => {
    const creditsReplied = Promise.withResolvers<void>();
    upstream.push(
      http.get(showUrl, async () => {
        await creditsReplied.promise;
        await new Promise<void>((resolve) => setImmediate(resolve));
        return status === 404
          ? HttpResponse.json({ private: "show-details" }, { status })
          : HttpResponse.json(sample);
      }),
      http.get(`${showUrl}/aggregate_credits`, () => {
        creditsReplied.resolve();
        return new HttpResponse("private credits failure", { status: 503 });
      }),
    );
    mockShow();
    const response = await post({ id: 22 });
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual([
      {
        _tag: "Exit",
        requestId: 0,
        exit: {
          _tag: "Failure",
          cause: [{ _tag: "Fail", error }],
        },
      },
    ]);
    expect(diagnostics).toEqual([...expectedLogs]);
  },
);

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
  expect(diagnostics).toEqual([]);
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

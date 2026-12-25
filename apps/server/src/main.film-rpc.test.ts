import { afterEach, beforeEach, expect, mock, spyOn, test } from "bun:test";
import { Logger } from "effect";
import { getResponse, type HttpHandler } from "msw";
import { http, HttpResponse } from "msw/http";
import { mediaHttp, readRpcSuccess } from "./media-http.test-helper";

const fetchHttp = globalThis.fetch;
const diagnostics: unknown[] = [];
const sendHttp = mediaHttp({
  token: "film-rpc-test-token",
  logger: Logger.make(({ logLevel, message }) => {
    if (logLevel === "Warn" || logLevel === "Error") diagnostics.push(message);
  }),
});
const movieUrl = "https://api.themoviedb.org/3/movie/11";
const upstream: HttpHandler[] = [];

const sample = {
  id: 11,
  title: "A film",
  runtime: 120,
  poster_path: "/film.jpg",
  newly_added_field: true,
};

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
  diagnostics.length = 0;
  mock.restore();
});

test.each([
  {},
  { id: 11 },
  { id: "011" },
  { id: "1000000000" },
  { id: "11", region: null },
  { id: "11", region: "FR" },
  { id: "11", api_key: "private-request-key" },
])("rejects invalid film input before contacting TMDB: %j", async (payload) => {
  const fetchMock = spyOn(globalThis, "fetch");
  const response = await post(payload);
  expect(response.status).toBe(400);
  expect(await response.json()).toEqual({ error: "Invalid RPC request" });
  expect(fetchMock).not.toHaveBeenCalled();
});

function failure(error: unknown) {
  return [
    {
      _tag: "Exit",
      requestId: 0,
      exit: { _tag: "Failure", cause: [{ _tag: "Fail", error }] },
    },
  ];
}

function mockFilm() {
  upstream.push(
    http.get(movieUrl, () => HttpResponse.json(sample)),
    http.get(`${movieUrl}/credits`, () => HttpResponse.json({ cast: [], crew: [] })),
    http.get(`${movieUrl}/videos`, () => HttpResponse.json({ results: [] })),
    http.get(`${movieUrl}/watch/providers`, () => HttpResponse.json({ results: {} })),
    http.get(`${movieUrl}/release_dates`, () => HttpResponse.json({ results: [] })),
  );
}

test.each([
  [404, { _tag: "MediaNotFound", id: "11" }, []],
  [
    200,
    { _tag: "MediaUnavailable" },
    [["Film unavailable", { reason: "provider-rejection", status: 503 }]],
  ],
] as const)(
  "Film RPC maps credits failing before primary status %i",
  async (status, error, expectedLogs) => {
    const creditsReplied = Promise.withResolvers<void>();
    upstream.push(
      http.get(movieUrl, async () => {
        await creditsReplied.promise;
        await new Promise<void>((resolve) => setImmediate(resolve));
        return status === 404
          ? new HttpResponse("private movie failure", { status })
          : HttpResponse.json(sample);
      }),
      http.get(`${movieUrl}/credits`, () => {
        creditsReplied.resolve();
        return new HttpResponse("private credits failure", { status: 503 });
      }),
    );
    mockFilm();
    const response = await post({ id: "11" });
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual(failure(error));
    expect(diagnostics).toEqual([...expectedLogs]);
  },
);

test.each([
  [
    "details upstream error",
    { reason: "provider-rejection", status: 429 },
    http.get(movieUrl, () => new HttpResponse("private film response", { status: 429 })),
  ],
  [
    "invalid upstream details",
    { reason: "invalid-response" },
    http.get(movieUrl, () => HttpResponse.json({ ...sample, runtime: 120.5 })),
  ],
  [
    "invalid upstream JSON",
    { reason: "invalid-response" },
    http.get(movieUrl, () => new HttpResponse("private invalid JSON")),
  ],
  [
    "invalid normalized details",
    { reason: "invalid-details" },
    http.get(movieUrl, () => HttpResponse.json({ ...sample, vote_average: 99 })),
  ],
  [
    "mismatched film id",
    { reason: "invalid-details" },
    http.get(movieUrl, () => HttpResponse.json({ ...sample, id: 12 })),
  ],
  [
    "adult film",
    { reason: "invalid-details" },
    http.get(movieUrl, () => HttpResponse.json({ ...sample, adult: true })),
  ],
  [
    "credits endpoint returns 404",
    { reason: "provider-rejection", status: 404 },
    http.get(`${movieUrl}/credits`, () => new HttpResponse("private credits", { status: 404 })),
  ],
  [
    "incomplete credits",
    { reason: "incomplete-details" },
    http.get(`${movieUrl}/credits`, () => HttpResponse.json({})),
  ],
  [
    "incomplete videos",
    { reason: "incomplete-details" },
    http.get(`${movieUrl}/videos`, () => HttpResponse.json({})),
  ],
  [
    "incomplete providers",
    { reason: "incomplete-details" },
    http.get(`${movieUrl}/watch/providers`, () => HttpResponse.json({})),
  ],
] as const)("redacts film failures: %s", async (_scenario, diagnostic, override) => {
  upstream.push(override);
  mockFilm();
  const response = await post({ id: "11" });
  expect(response.status).toBe(200);
  expect(await response.json()).toEqual(failure({ _tag: "MediaUnavailable" }));
  expect(diagnostics).toEqual([["Film unavailable", diagnostic]]);
});

test("disconnecting Film RPC aborts parallel upstream reads", async () => {
  const movie = Promise.withResolvers<AbortSignal>();
  const credits = Promise.withResolvers<AbortSignal>();
  const cancelled = Promise.withResolvers<void>();
  upstream.push(
    http.get(movieUrl, ({ request }) => {
      movie.resolve(request.signal);
      return cancelled.promise.then(() => HttpResponse.json(sample));
    }),
    http.get(`${movieUrl}/credits`, ({ request }) => {
      credits.resolve(request.signal);
      return cancelled.promise.then(() => HttpResponse.json({ cast: [], crew: [] }));
    }),
    http.get(`${movieUrl}/videos`, () => HttpResponse.json({ results: [] })),
    http.get(`${movieUrl}/watch/providers`, () => HttpResponse.json({ results: {} })),
    http.get(`${movieUrl}/release_dates`, () => HttpResponse.json({ results: [] })),
  );
  const controller = new AbortController();
  const pending = post({ id: "11" }, controller.signal).catch((error: unknown) => error);
  try {
    const signals = await Promise.all([movie.promise, credits.promise]);
    controller.abort();
    expect(await pending).toHaveProperty("name", "AbortError");
    await Promise.all(
      signals.map(
        (signal) =>
          new Promise<void>((resolve) => {
            if (signal.aborted) resolve();
            else signal.addEventListener("abort", () => resolve(), { once: true });
          }),
      ),
    );
    expect(diagnostics).toEqual([]);
  } finally {
    controller.abort();
    cancelled.resolve();
  }
}, 2000);

test("a defect reading Certification is redacted instead of becoming missing data", async () => {
  upstream.push(
    http.get(`${movieUrl}/release_dates`, () =>
      Object.defineProperty(HttpResponse.json({ results: [] }), "status", {
        get() {
          throw new Error("private certification defect");
        },
      }),
    ),
  );
  mockFilm();
  const response = await post({ id: "11" });
  expect(response.status).toBe(200);
  expect(await response.json()).toEqual(failure({ _tag: "MediaUnavailable" }));
  expect(diagnostics).toEqual([["Film unavailable: defect"]]);
});

function post(payload: unknown, signal?: AbortSignal) {
  return sendHttp("/media/rpc", {
    method: "POST",
    headers: { "content-type": "application/json", origin: "null" },
    body: JSON.stringify({ _tag: "Request", id: 0, tag: "Film", payload, headers: [] }),
    signal: signal ?? null,
  });
}

test("Film RPC combines credits, trailers, regional providers and certification", async () => {
  upstream.push(
    http.get(movieUrl, () => HttpResponse.json(sample)),
    http.get(`${movieUrl}/credits`, () =>
      HttpResponse.json({
        cast: [{ id: 22, name: "Actor", character: "Role", profile_path: "/actor.jpg" }],
        crew: [{ name: "Director", job: "Director" }],
      }),
    ),
    http.get(`${movieUrl}/videos`, () =>
      HttpResponse.json({
        results: [
          {
            site: "YouTube",
            type: "Trailer",
            official: true,
            key: "AbCdEfGhI_1",
            name: "Trailer",
          },
        ],
      }),
    ),
    http.get(`${movieUrl}/watch/providers`, () =>
      HttpResponse.json({
        results: {
          US: {
            link: "https://www.themoviedb.org/movie/11/watch?locale=US",
            flatrate: [{ provider_id: 1, provider_name: "US provider" }],
          },
          GB: {
            link: "https://www.themoviedb.org/movie/11/watch?locale=GB",
            rent: [{ provider_id: 2, provider_name: "GB provider" }],
          },
        },
      }),
    ),
    http.get(`${movieUrl}/release_dates`, () =>
      HttpResponse.json({
        results: [
          { iso_3166_1: "GB", release_dates: [{ certification: "15" }] },
          { iso_3166_1: "US", release_dates: [{ certification: " PG-13 " }] },
        ],
      }),
    ),
  );

  const gb = await post({ id: "11", region: "GB" });
  expect(gb.status).toBe(200);
  const gbValue = await readRpcSuccess(gb);
  expect(gbValue).toMatchObject({
    region: "GB",
    availability: { rent: [{ id: 2, name: "GB provider", logo: null }], flatrate: [] },
    film: {
      title: "A film",
      poster: "https://image.tmdb.org/t/p/w500/film.jpg",
      runtime: 120,
      certification: "PG-13",
      directors: ["Director"],
      cast: [
        {
          id: 22,
          name: "Actor",
          character: "Role",
          portrait: "https://image.tmdb.org/t/p/w185/actor.jpg",
        },
      ],
      trailers: [{ key: "AbCdEfGhI_1", name: "Trailer" }],
    },
  });

  upstream.unshift(
    http.get(`${movieUrl}/release_dates`, () => new HttpResponse(null, { status: 503 })),
  );
  const defaultRegion = await post({ id: "11" });
  expect(await defaultRegion.json()).toMatchObject([
    {
      exit: {
        _tag: "Success",
        value: {
          region: "US",
          film: { certification: null },
          availability: { flatrate: [{ id: 1, name: "US provider" }], rent: [] },
        },
      },
    },
  ]);
  expect(diagnostics).toEqual([]);
});

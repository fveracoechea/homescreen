import { afterAll, afterEach, beforeEach, expect, mock, spyOn, test } from "bun:test";
import { getResponse, type HttpHandler } from "msw";
import { http, HttpResponse } from "msw/http";

Bun.env.TMDB_API_ACCESS_TOKEN = "film-rpc-test-token";
const { mediaApp } = await import("./main");
const fetchHttp = globalThis.fetch;
const server = Bun.serve({ hostname: "127.0.0.1", port: 0, fetch: mediaApp.fetch });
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

test("maps a missing film to MediaNotFound even when related resources are missing", async () => {
  upstream.push(
    http.get(movieUrl, () => new HttpResponse("private movie failure", { status: 404 })),
    http.get(`${movieUrl}/*`, () => new HttpResponse("private resource failure", { status: 404 })),
  );
  const response = await post({ id: "11" });
  expect(response.status).toBe(200);
  expect(await response.json()).toEqual(failure({ _tag: "MediaNotFound", id: "11" }));
});

test.each([
  ["details upstream error", 503, {}],
  ["invalid upstream details", 200, { ...sample, runtime: 120.5 }],
  ["invalid normalized details", 200, { ...sample, vote_average: 99 }],
  ["mismatched film id", 200, { ...sample, id: 12 }],
  ["adult film", 200, { ...sample, adult: true }],
  ["missing credits", 200, sample],
])("redacts film failures: %s", async (_scenario, status, body) => {
  upstream.push(
    http.get(movieUrl, () =>
      HttpResponse.json({ ...body, private: "private details" }, { status }),
    ),
    http.get(`${movieUrl}/credits`, () =>
      _scenario === "missing credits"
        ? new HttpResponse("private credits", { status: 404 })
        : HttpResponse.json({ cast: [], crew: [] }),
    ),
    http.get(`${movieUrl}/videos`, () => HttpResponse.json({ results: [] })),
    http.get(`${movieUrl}/watch/providers`, () => HttpResponse.json({ results: {} })),
    http.get(`${movieUrl}/release_dates`, () => HttpResponse.json({ results: [] })),
  );
  const response = await post({ id: "11" });
  expect(response.status).toBe(200);
  expect(await response.json()).toEqual(failure({ _tag: "MediaUnavailable" }));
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
  } finally {
    controller.abort();
    cancelled.resolve();
  }
}, 2000);

afterAll(() => server.stop(true));

function post(payload: unknown, signal?: AbortSignal) {
  // @effect-diagnostics-next-line globalFetch:off
  return fetchHttp(new URL("/media/rpc", server.url), {
    method: "POST",
    headers: { "content-type": "application/json", origin: "null" },
    body: JSON.stringify({ _tag: "Request", id: 0, tag: "Film", payload, headers: [] }),
    signal: signal ?? null,
  });
}

test("Film RPC preserves legacy credits, trailers, regional providers and certification", async () => {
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
  // @effect-diagnostics-next-line globalFetch:off
  const legacy = await fetchHttp(new URL("/media/movies/11?region=GB", server.url));
  expect(legacy.status).toBe(200);
  const gbValue: unknown = await legacy.json();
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
  expect(await gb.json()).toEqual([
    { _tag: "Exit", requestId: 0, exit: { _tag: "Success", value: gbValue } },
  ]);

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
});

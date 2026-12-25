import { afterEach, expect, mock, spyOn, test } from "bun:test";
import { Option, Tracer } from "effect";
import { getResponse, type HttpHandler } from "msw";
import { http, HttpResponse } from "msw/http";
import { mediaHttp } from "./media-http.test-helper";

const spans: { name: string; parent: string | undefined }[] = [];
const request = mediaHttp({
  token: "discovery-rails-test-token",
  tracer: Tracer.make({
    span(options) {
      const parent = Option.getOrUndefined(options.parent);
      spans.push({ name: options.name, parent: parent?._tag === "Span" ? parent.name : undefined });
      return new Tracer.NativeSpan(options);
    },
  }),
});
const tmdb = "https://api.themoviedb.org/3";

afterEach(() => {
  spans.length = 0;
  mock.restore();
});

function fixture(...handlers: HttpHandler[]) {
  spyOn(globalThis, "fetch").mockImplementation(
    Object.assign(
      async (input: string | URL | Request, init?: RequestInit) => {
        const request =
          input instanceof Request ? new Request(input, init) : new Request(String(input), init);
        const response = await getResponse(handlers, request);
        if (!response) throw new Error("Unexpected Discovery request");
        return response;
      },
      { preconnect: globalThis.fetch.preconnect },
    ),
  );
}

function post(payload: unknown) {
  return request("/media/rpc", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ _tag: "Request", id: 0, tag: "Discovery", payload, headers: [] }),
  });
}

test("the streaming rail defaults to US and preserves regional results", async () => {
  const regions: (string | null)[] = [];
  fixture(
    http.get(`${tmdb}/discover/movie`, ({ request }) => {
      const params = new URL(request.url).searchParams;
      regions.push(params.get("watch_region"));
      expect(params.get("with_watch_monetization_types")).toBe("flatrate");
      return HttpResponse.json({ results: [{ id: 1, title: "Film" }] });
    }),
  );
  const implicit = await post({ section: "popular", category: "streaming" });
  expect(implicit.status).toBe(200);
  const explicit = await post({ section: "popular", category: "streaming", region: "GB" });
  expect(explicit.status).toBe(200);
  const expected = {
    source: "live",
    items: [
      {
        id: 1,
        title: "Film",
        overview: "",
        year: "",
        artwork: null,
        poster: null,
        kind: "movie",
        trailer: null,
      },
    ],
  };
  const wire = [{ _tag: "Exit", requestId: 0, exit: { _tag: "Success", value: expected } }];
  expect(await implicit.json()).toEqual(wire);
  expect(await explicit.json()).toEqual(wire);
  expect(regions).toEqual(["US", "GB"]);
  expect(spans).toContainEqual({
    name: "Tmdb.discovery.availableMovies",
    parent: "MediaCatalog.discovery.cards",
  });
});

test.each([
  { section: "trending", category: "popular" },
  { section: "trending", category: "today" },
  { section: "popular", category: "popular" },
  { section: "trailers", category: "week" },
  { section: "popular", category: "rent", region: "FR" },
  { section: "popular", category: "rent", page: 2 },
])("rejects unsupported Discovery parameters without calling TMDB: %j", async (payload) => {
  const fetch = spyOn(globalThis, "fetch");
  const response = await post(payload);
  expect(response.status).toBe(400);
  expect(fetch).not.toHaveBeenCalled();
});

test.each([
  {
    section: "trending",
    category: "week",
    path: "/trending/all/week",
    kind: "movie",
    params: { language: "en-US" },
    item: { id: 1, title: "Film", media_type: "movie" },
  },
  {
    section: "popular",
    category: "tv",
    path: "/tv/on_the_air",
    kind: "tv",
    params: { language: "en-US", page: "1" },
    item: { id: 1, name: "Show" },
  },
  {
    section: "popular",
    category: "rent",
    path: "/discover/movie",
    kind: "movie",
    params: { watch_region: "CA", with_watch_monetization_types: "rent", page: "1" },
    item: { id: 1, title: "Film" },
  },
  {
    section: "popular",
    category: "theaters",
    path: "/movie/now_playing",
    kind: "movie",
    params: { region: "CA", page: "1" },
    item: { id: 1, title: "Film" },
  },
])("preserves the $category rail's upstream source and filters adults", async (scenario) => {
  fixture(
    http.get(`${tmdb}${scenario.path}`, ({ request }) => {
      const params = new URL(request.url).searchParams;
      for (const [key, value] of Object.entries(scenario.params))
        expect(params.get(key)).toBe(value);
      return HttpResponse.json({
        results: [scenario.item, { ...scenario.item, id: 2, adult: true }],
      });
    }),
  );
  const response = await post({
    section: scenario.section,
    category: scenario.category,
    region: "CA",
  });
  expect(response.status).toBe(200);
  expect(await response.json()).toMatchObject([
    {
      exit: { _tag: "Success", value: { items: [{ id: 1, kind: scenario.kind, trailer: null }] } },
    },
  ]);
});

const popularFilms = http.get(`${tmdb}/movie/popular`, () =>
  HttpResponse.json({
    results: Array.from({ length: 5 }, (_, index) => ({ id: index + 1, title: "Film" })),
  }),
);
const trailer = {
  key: "AbCdEfGhI_1",
  name: "New official trailer",
  type: "Trailer",
  site: "YouTube",
  official: true,
  published_at: "2026-12-01",
};
const unavailable = [
  {
    _tag: "Exit",
    requestId: 0,
    exit: { _tag: "Failure", cause: [{ _tag: "Fail", error: { _tag: "MediaUnavailable" } }] },
  },
];

test("trailer rails request a batch of four, keep order and omit titles without an official trailer", async () => {
  const started: number[] = [];
  const firstBatch = Promise.withResolvers<void>();
  const release = Promise.withResolvers<void>();
  fixture(
    popularFilms,
    http.get(`${tmdb}/movie/:id/videos`, async ({ params, request }) => {
      const id = Number(params.id);
      expect(new URL(request.url).searchParams.get("language")).toBe("en-US");
      started.push(id);
      if (started.length === 4) firstBatch.resolve();
      if (id <= 4) await release.promise;
      return HttpResponse.json({
        results:
          id === 1 || id === 5
            ? [{ ...trailer, name: "Old official trailer", published_at: "2026-11-01" }, trailer]
            : [{ ...trailer, official: false }],
      });
    }),
  );
  const pending = post({ section: "trailers", category: "popular" });
  try {
    await firstBatch.promise;
    expect([...started].sort((left, right) => left - right)).toEqual([1, 2, 3, 4]);
  } finally {
    release.resolve();
  }
  const response = await pending;
  expect(await response.json()).toMatchObject([
    {
      exit: {
        _tag: "Success",
        value: {
          items: [
            { id: 1, trailer: { key: trailer.key, name: trailer.name } },
            { id: 5, trailer: { key: trailer.key, name: trailer.name } },
          ],
        },
      },
    },
  ]);
  expect(started.at(-1)).toBe(5);
});

test("a failed TV trailer read returns only a client-safe failure, and the next read can recover", async () => {
  let available = false;
  fixture(
    http.get(`${tmdb}/tv/on_the_air`, () =>
      HttpResponse.json({
        results: [
          { id: 7, name: "Show" },
          { id: 8, name: "Another show" },
        ],
      }),
    ),
    http.get(`${tmdb}/tv/7/videos`, () => HttpResponse.json({ results: [trailer] })),
    http.get(`${tmdb}/tv/8/videos`, () =>
      available ? HttpResponse.json({ results: [] }) : new HttpResponse("private", { status: 503 }),
    ),
  );
  const query = { section: "trailers", category: "tv" };
  const failed = await post(query);
  expect(await failed.json()).toEqual(unavailable);
  available = true;
  const recovered = await post(query);
  expect(await recovered.json()).toMatchObject([
    {
      exit: {
        _tag: "Success",
        value: {
          items: [{ id: 7, kind: "tv", trailer: { key: trailer.key, name: trailer.name } }],
        },
      },
    },
  ]);
});

test("one eight-second Discovery deadline spans both trailer batches", async () => {
  const cancelled: number[] = [];
  fixture(
    popularFilms,
    http.get(`${tmdb}/movie/:id/videos`, async ({ params, request }) => {
      const id = Number(params.id);
      const interrupted = Promise.withResolvers<void>();
      const onAbort = () => {
        cancelled.push(id);
        interrupted.resolve();
      };
      request.signal.addEventListener("abort", onAbort, { once: true });
      try {
        await Promise.race([Bun.sleep(4250), interrupted.promise]);
        return HttpResponse.json({ results: [trailer] });
      } finally {
        request.signal.removeEventListener("abort", onAbort);
      }
    }),
  );
  const response = await post({ section: "trailers", category: "popular" });
  expect(await response.json()).toEqual(unavailable);
  expect(cancelled).toEqual([5]);
}, 12000);

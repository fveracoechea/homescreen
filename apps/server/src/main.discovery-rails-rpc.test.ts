import { afterEach, expect, mock, spyOn, test } from "bun:test";
import { Clock, Effect, Fiber, Layer, Option, Queue, type Scope, Stream, Tracer } from "effect";
import { TestClock } from "effect/testing";
import { getResponse, type HttpHandler } from "msw";
import { http, HttpResponse } from "msw/http";
import { EffectTest } from "./lib/effect-test";
import { mediaHttp, mediaWebHandler, readRpcSuccess, rpcRequest } from "./media-http.test-helper";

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
  return request("/media/rpc", rpcRequest({ tag: "Discovery", payload }));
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

const films = Array.from({ length: 5 }, (_, index) => ({ id: index + 1, title: "Film" }));
const popularFilms = http.get(`${tmdb}/movie/popular`, () => HttpResponse.json({ results: films }));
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

async function withVirtualRail(
  check: (
    read: Effect.Effect<Response>,
  ) => Effect.Effect<void, unknown, TestClock.TestClock | Scope.Scope>,
) {
  const { call, dispose } = mediaWebHandler({ token: "discovery-rails-test-token" });
  try {
    await EffectTest.run({
      layer: Layer.empty,
      effect: Effect.gen(function* () {
        const read = call({
          tag: "Discovery",
          payload: { section: "trailers", category: "popular" },
        });
        yield* check(read);
      }),
    });
  } finally {
    await dispose();
  }
}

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

test.each(["12", "Thu, 01 Jan 1970 00:00:12 GMT"])(
  "Retry-After %s stops fresh Trailer requests without extending the rail deadline",
  (retryAfter) =>
    withVirtualRail((read) =>
      Effect.gen(function* () {
        let lists = 0;
        let videos = 0;
        fixture(
          http.get(`${tmdb}/movie/popular`, () => {
            lists++;
            return HttpResponse.json({ results: films.slice(0, 1) });
          }),
          http.get(`${tmdb}/movie/1/videos`, () => {
            videos++;
            return videos === 1
              ? new HttpResponse(null, { status: 429, headers: { "Retry-After": retryAfter } })
              : HttpResponse.json({ results: [trailer] });
          }),
        );

        const started = yield* Clock.currentTimeMillis;
        const failed = yield* read;
        expect(failed.headers.get("Retry-After")).toBeNull();
        expect(yield* Effect.promise(() => failed.json())).toEqual(unavailable);
        expect((yield* Clock.currentTimeMillis) - started).toBe(0);
        expect([lists, videos]).toEqual([1, 1]);

        for (const delay of [8000, 3999]) {
          yield* TestClock.adjust(delay);
          const blocked = yield* read;
          expect(yield* Effect.promise(() => blocked.json())).toEqual(unavailable);
          expect([lists, videos]).toEqual([1, 1]);
        }

        yield* TestClock.adjust("1 millis");
        expect([lists, videos]).toEqual([1, 1]);
        const readable = yield* read;
        expect(yield* Effect.promise(() => readRpcSuccess(readable))).toMatchObject({
          items: [{ id: 1, trailer: { key: trailer.key } }],
        });
        expect([lists, videos]).toEqual([2, 2]);
      }),
    ),
);

interface VideoDelay {
  ms: number;
  release: () => void;
}

test.each([
  { outcome: "transient 503", status: 503, failedReads: 1 },
  { outcome: "persistent 503", status: 503, failedReads: 2 },
  { outcome: "429 with a malformed Retry-After", status: 429, failedReads: 1 },
  { outcome: "invalid payload", status: 200, failedReads: 1 },
  { outcome: "401", status: 401, failedReads: 1 },
  { outcome: "404", status: 404, failedReads: 1 },
])("a Trailer $outcome is attempted once per RPC", ({ status, failedReads }) =>
  withVirtualRail((read) =>
    Effect.gen(function* () {
      let videos = 0;
      fixture(
        http.get(`${tmdb}/movie/popular`, () => HttpResponse.json({ results: films.slice(0, 1) })),
        http.get(`${tmdb}/movie/1/videos`, () => {
          videos++;
          return videos <= failedReads
            ? new HttpResponse("invalid upstream payload", {
                status,
                headers: status === 429 ? { "Retry-After": "-12" } : {},
              })
            : HttpResponse.json({ results: [trailer] });
        }),
      );

      for (let attempt = 1; attempt <= failedReads; attempt++) {
        const failed = yield* read;
        expect(yield* Effect.promise(() => failed.json())).toEqual(unavailable);
        expect(videos).toBe(attempt);
      }

      const fresh = yield* read;
      expect(yield* Effect.promise(() => readRpcSuccess(fresh))).toMatchObject({
        items: [{ id: 1, trailer: { key: trailer.key } }],
      });
      expect(videos).toBe(failedReads + 1);
    }),
  ),
);

test("cancelling a Trailer RPC during a provider delay leaves no retry pending", () =>
  withVirtualRail((read) =>
    Effect.gen(function* () {
      const started = Promise.withResolvers<void>();
      const aborted = Promise.withResolvers<void>();
      let videos = 0;
      fixture(
        http.get(`${tmdb}/movie/popular`, () => HttpResponse.json({ results: films.slice(0, 1) })),
        http.get(`${tmdb}/movie/1/videos`, async ({ request }) => {
          videos++;
          if (videos === 1) {
            request.signal.addEventListener("abort", () => aborted.resolve(), { once: true });
            started.resolve();
            await aborted.promise;
          }
          return HttpResponse.json({ results: [trailer] });
        }),
      );

      const pending = yield* Effect.forkChild(read);
      yield* Effect.promise(() => started.promise);
      yield* TestClock.adjust("1 second");
      yield* Fiber.interrupt(pending);
      yield* Effect.promise(() => aborted.promise);
      yield* TestClock.adjust("30 seconds");
      expect(videos).toBe(1);

      const fresh = yield* read;
      expect(yield* Effect.promise(() => readRpcSuccess(fresh))).toMatchObject({
        items: [{ id: 1, trailer: { key: trailer.key } }],
      });
      expect(videos).toBe(2);
    }),
  ));

test("the Trailer rail deadline includes the list, aborts active reads, and permits recovery", async () => {
  const listStarted = Promise.withResolvers<void>();
  const releaseList = Promise.withResolvers<void>();
  const firstVideosStarted = Promise.withResolvers<void>();
  const releaseFirstVideos = Promise.withResolvers<void>();
  const videosStarted = Promise.withResolvers<void>();
  const releaseVideos = Promise.withResolvers<void>();
  const started = new Set<number>();
  const aborted = new Set<number>();
  let recovering = false;
  fixture(
    http.get(`${tmdb}/movie/popular`, async () => {
      if (recovering) return HttpResponse.json({ results: films.slice(0, 1) });
      listStarted.resolve();
      await releaseList.promise;
      return HttpResponse.json({
        results: Array.from({ length: 9 }, (_, index) => ({ id: index + 1, title: "Film" })),
      });
    }),
    http.get(`${tmdb}/movie/:id/videos`, async ({ params, request }) => {
      if (recovering) return HttpResponse.json({ results: [trailer] });
      const id = Number(params.id);
      started.add(id);
      if (id <= 4) {
        if (started.size === 4) firstVideosStarted.resolve();
        await releaseFirstVideos.promise;
      } else {
        request.signal.addEventListener("abort", () => aborted.add(id), { once: true });
        if (started.size === 8) videosStarted.resolve();
        await releaseVideos.promise;
      }
      return HttpResponse.json({ results: [trailer] });
    }),
  );
  try {
    await withVirtualRail((read) =>
      Effect.gen(function* () {
        const stalled = yield* Effect.forkChild(read);
        yield* Effect.promise(() => listStarted.promise);
        yield* TestClock.adjust("3 seconds");
        releaseList.resolve();
        yield* Effect.promise(() => firstVideosStarted.promise);
        yield* TestClock.adjust("1 second");
        releaseFirstVideos.resolve();
        yield* Effect.promise(() => videosStarted.promise);
        yield* TestClock.adjust("3999 millis");
        expect(aborted.size).toBe(0);
        yield* TestClock.adjust("1 millis");
        expect([...started].sort((left, right) => left - right)).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
        expect([...aborted].sort((left, right) => left - right)).toEqual([5, 6, 7, 8]);
        const response = yield* Fiber.join(stalled);
        expect(response.status).toBe(200);
        expect(yield* Effect.promise(() => response.json())).toEqual(unavailable);

        recovering = true;
        const recovered = yield* read;
        expect(yield* Effect.promise(() => readRpcSuccess(recovered))).toMatchObject({
          items: [{ id: 1, trailer: { key: trailer.key, name: trailer.name } }],
        });
      }),
    );
  } finally {
    releaseList.resolve();
    releaseFirstVideos.resolve();
    releaseVideos.resolve();
  }
});

test.each([
  { workload: "uniform", slowMs: 100, elapsedMs: 500, starts: 20, late429: false },
  { workload: "skewed", slowMs: 1000, elapsedMs: 5000, starts: 20, late429: false },
  { workload: "delayed 429", slowMs: 950, elapsedMs: 950, starts: 4, late429: true },
])("$workload Trailer rail: $elapsedMs virtual ms and $starts video starts", (scenario) =>
  withVirtualRail((read) =>
    Effect.gen(function* () {
      const started = yield* Queue.unbounded<void>();
      const delays = yield* Queue.unbounded<VideoDelay>();
      yield* Stream.fromQueue(delays).pipe(
        Stream.mapEffect(
          (delay) =>
            Effect.gen(function* () {
              const timer = yield* Effect.forkChild(Effect.sleep(delay.ms), {
                startImmediately: true,
              });
              yield* Queue.offer(started, undefined);
              yield* Fiber.join(timer);
              delay.release();
            }),
          { concurrency: "unbounded", unordered: true },
        ),
        Stream.runDrain,
        Effect.forkScoped,
      );
      let starts = 0;
      fixture(
        http.get(`${tmdb}/movie/popular`, () =>
          HttpResponse.json({
            results: Array.from({ length: 21 }, (_, index) => ({ id: index + 1, title: "Film" })),
          }),
        ),
        http.get(`${tmdb}/movie/:id/videos`, async ({ params, request }) => {
          const id = Number(params.id);
          const slow = scenario.late429 ? id === 1 : id % 4 === 1;
          request.signal.throwIfAborted();
          const pending = Promise.withResolvers<void>();
          const abort = () => pending.reject(request.signal.reason);
          request.signal.addEventListener("abort", abort, { once: true });
          starts++;
          Queue.offerUnsafe(delays, { ms: slow ? scenario.slowMs : 100, release: pending.resolve });
          try {
            await pending.promise;
          } finally {
            request.signal.removeEventListener("abort", abort);
          }
          return scenario.late429 && id === 1
            ? new HttpResponse("private", { status: 429 })
            : HttpResponse.json({ results: [trailer] });
        }),
      );
      const startedAt = yield* Clock.currentTimeMillis;
      const rail = yield* Effect.forkChild(
        Effect.gen(function* () {
          const response = yield* read;
          const finishedAt = yield* Clock.currentTimeMillis;
          return { response, elapsedMs: finishedAt - startedAt };
        }),
      );
      for (let batch = 0; batch < scenario.starts / 4; batch++) {
        yield* Queue.takeN(started, 4);
        yield* TestClock.adjust(scenario.slowMs);
      }
      const { response, elapsedMs } = yield* Fiber.join(rail);
      expect(starts).toBe(scenario.starts);
      expect(elapsedMs).toBe(scenario.elapsedMs);
      if (scenario.late429) {
        expect(yield* Effect.promise(() => response.json())).toEqual(unavailable);
      } else {
        expect(yield* Effect.promise(() => readRpcSuccess(response))).toMatchObject({
          items: Array.from({ length: 20 }, (_, index) => ({ id: index + 1 })),
        });
      }
    }),
  ),
);

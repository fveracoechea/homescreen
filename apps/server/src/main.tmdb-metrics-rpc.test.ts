import { afterEach, expect, mock, spyOn, test } from "bun:test";
import { Context, Effect, Fiber, Layer, Logger, Metric } from "effect";
import { TestClock } from "effect/testing";
import { EffectTest } from "./lib/effect-test";
import { mediaHttp, mediaWebHandler, readRpcSuccess, rpcRequest } from "./media-http.test-helper";

const metrics: Metric.MetricRegistry = new Map();
const context = Context.make(Metric.MetricRegistry, metrics);
const token = "sentinel-tmdb-access-token";
const diagnostics: unknown[] = [];
let onReport: ((report: string) => void) | undefined;
const request = mediaHttp({
  metrics,
  token,
  tmdbMetricsLogIntervalMs: 100,
  logger: Logger.make(({ message }) => {
    diagnostics.push(message);
    if (Array.isArray(message) && message[0] === "TMDB metrics" && typeof message[1] === "string")
      onReport?.(message[1]);
  }),
});

afterEach(() => {
  metrics.clear();
  diagnostics.length = 0;
  onReport = undefined;
  mock.restore();
});

function post(input: Parameters<typeof rpcRequest>[0]) {
  return request("/media/rpc", rpcRequest(input));
}

async function withVirtualMetrics(
  check: (
    call: ReturnType<typeof mediaWebHandler>["call"],
  ) => Effect.Effect<void, unknown, TestClock.TestClock>,
) {
  const { call, dispose } = mediaWebHandler({ metrics, token });
  try {
    await EffectTest.run({ layer: Layer.empty, effect: check(call) });
  } finally {
    await dispose();
  }
}

function fixture(respond: (request: Request) => Response | Promise<Response>) {
  spyOn(globalThis, "fetch").mockImplementation(
    Object.assign(
      async (input: string | URL | Request, init?: RequestInit) =>
        respond(
          input instanceof Request ? new Request(input, init) : new Request(String(input), init),
        ),
      { preconnect: globalThis.fetch.preconnect },
    ),
  );
}

interface MetricInput {
  id: string;
  operation: string;
}

function metric(input: MetricInput) {
  const { id, operation } = input;
  return Metric.snapshotUnsafe(context).find(
    (entry) => entry.id === `tmdb_${id}` && entry.attributes?.operation === operation,
  );
}

function frequencies(input: MetricInput) {
  const entry = metric(input);
  if (entry?.type !== "Frequency") throw new Error(`Expected ${input.id} frequency metric`);
  return Object.fromEntries(entry.state.occurrences);
}

test("Discovery counts running reads and the peak before recording completed durations", async () => {
  const batch = Promise.withResolvers<void>();
  const releaseBody = Promise.withResolvers<void>();
  let arrived = 0;
  fixture((request) => {
    if (new URL(request.url).pathname === "/3/movie/popular") {
      return Response.json({ results: [1, 2, 3, 4].map((id) => ({ id, title: "Fixture movie" })) });
    }
    return new Response(
      new ReadableStream({
        async start(controller) {
          arrived += 1;
          if (arrived === 4) batch.resolve();
          await releaseBody.promise;
          controller.enqueue(new TextEncoder().encode('{"results":[]}'));
          controller.close();
        },
      }),
    );
  });
  expect(Metric.snapshotUnsafe(context)).toEqual([]);

  try {
    await withVirtualMetrics((call) =>
      Effect.gen(function* () {
        const pending = yield* Effect.forkChild(call({ tag: "Discovery", payload: trailers }));
        yield* Effect.promise(() => batch.promise);
        expect(metric({ id: "requests_started", operation: "movie-popular" })?.state).toMatchObject(
          { count: 1 },
        );
        expect(metric({ id: "requests_started", operation: "movie-videos" })?.state).toMatchObject({
          count: 4,
        });
        expect(metric({ id: "requests_active", operation: "movie-videos" })?.state).toEqual({
          value: 4,
        });
        expect(metric({ id: "requests_active", operation: "total" })?.state).toEqual({ value: 4 });
        expect(metric({ id: "request_duration_ms", operation: "movie-videos" })).toBeUndefined();
        yield* TestClock.adjust("40 millis");
        releaseBody.resolve();
        const response = yield* Fiber.join(pending);
        expect(yield* Effect.promise(() => readRpcSuccess(response))).toMatchObject({ items: [] });
      }),
    );
  } finally {
    releaseBody.resolve();
  }
  expect(metric({ id: "requests_active", operation: "movie-videos" })?.state).toEqual({ value: 0 });
  expect(metric({ id: "requests_active", operation: "total" })?.state).toEqual({ value: 0 });
  expect(metric({ id: "requests_peak_active", operation: "movie-videos" })?.state).toEqual({
    value: 4,
  });
  expect(metric({ id: "requests_peak_active", operation: "total" })?.state).toEqual({ value: 4 });
  const duration = metric({ id: "request_duration_ms", operation: "movie-videos" });
  expect(duration?.type).toBe("Histogram");
  if (duration?.type !== "Histogram") throw new Error("Expected a duration histogram");
  expect(duration.state.count).toBe(4);
  expect(duration.state.min).toBe(40);
});

const movieId = 876543219;
const movie = `/3/movie/${movieId}`;
const show = `/3/tv/${movieId}`;
const trailers = { section: "trailers", category: "popular" };

function titleResponse(path: string) {
  switch (path) {
    case movie:
      return Response.json({ id: movieId, title: "sentinel-movie-title" });
    case show:
      return Response.json({ id: movieId, name: "sentinel-show-name" });
    case `${movie}/credits`:
      return Response.json({ cast: [], crew: [] });
    case `${show}/aggregate_credits`:
      return Response.json({ cast: [] });
    case `${movie}/watch/providers`:
    case `${show}/watch/providers`:
      return Response.json({ results: {} });
    default:
      return Response.json({ results: [] });
  }
}

test("overlapping Discovery and detail reads count only the shared upstream work", async () => {
  const railVideo = Promise.withResolvers<AbortSignal>();
  const detailsStarted = Promise.withResolvers<void>();
  const release = Promise.withResolvers<void>();
  let arrived = 0;
  fixture(async (request) => {
    const { pathname } = new URL(request.url);
    if (pathname === "/3/movie/popular")
      return Response.json({ results: [{ id: movieId, title: "sentinel-movie-title" }] });
    arrived += 1;
    if (arrived === 1) railVideo.resolve(request.signal);
    if (arrived === 10) detailsStarted.resolve();
    await release.promise;
    return titleResponse(pathname);
  });
  const controller = new AbortController();
  const rail = post({ tag: "Discovery", payload: trailers, signal: controller.signal }).catch(
    (error: unknown) => error,
  );
  const upstreamSignal = await railVideo.promise;
  const film = post({ tag: "Film", payload: { id: String(movieId) } });
  const series = post({ tag: "Show", payload: { id: movieId } });
  try {
    await detailsStarted.promise;
    expect(metric({ id: "requests_started", operation: "movie-videos" })?.state).toMatchObject({
      count: 1,
    });
    expect(metric({ id: "requests_started", operation: "tv-videos" })?.state).toMatchObject({
      count: 1,
    });
    expect(metric({ id: "video_overlaps", operation: "movie-videos" })).toBeUndefined();
    expect(metric({ id: "video_overlaps", operation: "tv-videos" })).toBeUndefined();
    expect(metric({ id: "requests_active", operation: "total" })?.state).toEqual({ value: 10 });
    controller.abort();
    expect(await rail).toHaveProperty("name", "AbortError");
    expect(upstreamSignal.aborted).toBe(false);
  } finally {
    controller.abort();
    release.resolve();
    await Promise.all([rail, film, series]);
  }
  expect(await readRpcSuccess(await film)).toMatchObject({ film: { id: movieId } });
  expect(await readRpcSuccess(await series)).toMatchObject({ show: { id: movieId } });
  expect(metric({ id: "requests_active", operation: "movie-videos" })?.state).toEqual({ value: 0 });
  expect(metric({ id: "requests_active", operation: "tv-videos" })?.state).toEqual({ value: 0 });
  expect(metric({ id: "requests_active", operation: "total" })?.state).toEqual({ value: 0 });
  expect(metric({ id: "requests_peak_active", operation: "total" })?.state).toEqual({ value: 10 });
  expect(frequencies({ id: "request_outcomes", operation: "movie-videos" })).toEqual({
    success: 1,
  });
  expect(await readRpcSuccess(await post({ tag: "Discovery", payload: trailers }))).toMatchObject({
    items: [],
  });
  expect(metric({ id: "requests_started", operation: "movie-videos" })?.state).toMatchObject({
    count: 2,
  });
});

test("provider failures are counted by bounded reason and status class with redacted diagnostics", async () => {
  const payload = "sentinel-upstream-payload";
  const exception = "sentinel-upstream-exception";
  const filmInput = { id: String(movieId) };
  const upstreamCases = [
    () => new Response(payload, { status: 429 }),
    () => new Response(payload, { status: 503 }),
    () => new Response(payload),
    () => Response.json({ id: movieId, title: "sentinel-movie-title", runtime: payload }),
    () => {
      throw new Error(exception);
    },
  ];
  for (const respond of upstreamCases) {
    fixture((request) => {
      expect(request.headers.get("authorization")).toBe(`Bearer ${token}`);
      const { pathname } = new URL(request.url);
      return pathname === movie ? respond() : titleResponse(pathname);
    });
    const response = await post({ tag: "Film", payload: filmInput });
    expect(await response.json()).toEqual([
      {
        _tag: "Exit",
        requestId: 0,
        exit: { _tag: "Failure", cause: [{ _tag: "Fail", error: { _tag: "MediaUnavailable" } }] },
      },
    ]);
  }
  expect(frequencies({ id: "request_outcomes", operation: "movie-details" })).toEqual({
    throttled: 1,
    "http-error": 1,
    "invalid-response": 2,
    "transport-error": 1,
  });
  expect(frequencies({ id: "http_status_class", operation: "movie-details" })).toEqual({
    "2xx": 2,
    "4xx": 1,
    "5xx": 1,
  });
  expect(metric({ id: "requests_active", operation: "total" })?.state).toEqual({ value: 0 });
  const logged = Promise.withResolvers<string>();
  onReport = logged.resolve;
  const dump = await logged.promise;
  expect(dump).toContain("tmdb_request_outcomes");
  expect(dump).toContain("operation: movie-details");
  expect(dump).toContain("throttled");
  const report = `${dump}\n${JSON.stringify(diagnostics)}`;
  for (const sentinel of [
    token,
    String(movieId),
    "sentinel-movie-title",
    "sentinel-show-name",
    "api.themoviedb.org",
    payload,
    exception,
  ]) {
    expect(report).not.toContain(sentinel);
  }
});

test("a stalled 200 body counts as a timeout through decode and clears active work", async () => {
  const body = Promise.withResolvers<void>();
  const started = Promise.withResolvers<void>();
  fixture(
    () =>
      new Response(
        new ReadableStream({
          async start(controller) {
            started.resolve();
            await body.promise;
            controller.close();
          },
        }),
      ),
  );
  try {
    await withVirtualMetrics((call) =>
      Effect.gen(function* () {
        const stalled = yield* Effect.forkChild(
          call({
            tag: "Discovery",
            payload: { section: "trending", category: "week" },
          }),
        );
        yield* Effect.promise(() => started.promise);
        yield* TestClock.adjust("4999 millis");
        expect(metric({ id: "requests_active", operation: "total" })?.state).toEqual({ value: 1 });
        yield* TestClock.adjust("1 millis");
        const response = yield* Fiber.join(stalled);
        expect(yield* Effect.promise(() => response.json())).toMatchObject([
          { exit: { _tag: "Failure", cause: [{ error: { _tag: "MediaUnavailable" } }] } },
        ]);
      }),
    );
    expect(frequencies({ id: "http_status_class", operation: "trending-week" })).toEqual({
      "2xx": 1,
    });
    expect(frequencies({ id: "request_outcomes", operation: "trending-week" })).toEqual({
      timeout: 1,
    });
    expect(metric({ id: "requests_active", operation: "total" })?.state).toEqual({ value: 0 });
    const duration = metric({ id: "request_duration_ms", operation: "trending-week" });
    if (duration?.type !== "Histogram") throw new Error("Expected a duration histogram");
    expect(duration.state.min).toBe(5000);
  } finally {
    body.resolve();
  }
});

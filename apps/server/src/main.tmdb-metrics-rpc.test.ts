import { afterEach, expect, mock, spyOn, test } from "bun:test";
import { Context, Logger, Metric } from "effect";
import { mediaHttp, readRpcSuccess } from "./media-http.test-helper";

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

function post(tag: "Discovery" | "Film" | "Show", payload: unknown, signal?: AbortSignal) {
  return request("/media/rpc", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ _tag: "Request", id: 0, tag, payload, headers: [] }),
    signal: signal ?? null,
  });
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

function metric(id: string, operation: string) {
  return Metric.snapshotUnsafe(context).find(
    (entry) => entry.id === `tmdb_${id}` && entry.attributes?.operation === operation,
  );
}

function frequencies(id: string, operation: string) {
  const entry = metric(id, operation);
  if (entry?.type !== "Frequency") throw new Error(`Expected ${id} frequency metric`);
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

  const pending = post("Discovery", { section: "trailers", category: "popular" });
  try {
    await batch.promise;
    expect(metric("requests_started", "movie-popular")?.state).toMatchObject({ count: 1 });
    expect(metric("requests_started", "movie-videos")?.state).toMatchObject({ count: 4 });
    expect(metric("requests_active", "movie-videos")?.state).toEqual({ value: 4 });
    expect(metric("requests_active", "total")?.state).toEqual({ value: 4 });
    expect(metric("request_duration_ms", "movie-videos")).toBeUndefined();
    await Bun.sleep(40);
  } finally {
    releaseBody.resolve();
  }
  expect(await readRpcSuccess(await pending)).toMatchObject({ items: [] });
  expect(metric("requests_active", "movie-videos")?.state).toEqual({ value: 0 });
  expect(metric("requests_active", "total")?.state).toEqual({ value: 0 });
  expect(metric("requests_peak_active", "movie-videos")?.state).toEqual({ value: 4 });
  expect(metric("requests_peak_active", "total")?.state).toEqual({ value: 4 });
  const duration = metric("request_duration_ms", "movie-videos");
  expect(duration?.type).toBe("Histogram");
  if (duration?.type !== "Histogram") throw new Error("Expected a duration histogram");
  expect(duration.state.count).toBe(4);
  expect(duration.state.min).toBeGreaterThanOrEqual(40);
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

test("overlapping Discovery and detail reads count only identical video work and clear active counts on disconnect", async () => {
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
    if (arrived === 11) detailsStarted.resolve();
    await release.promise;
    return titleResponse(pathname);
  });
  const controller = new AbortController();
  const rail = post("Discovery", trailers, controller.signal).catch((error: unknown) => error);
  const upstreamSignal = await railVideo.promise;
  const film = post("Film", { id: String(movieId) });
  const series = post("Show", { id: movieId });
  try {
    await detailsStarted.promise;
    expect(metric("requests_started", "movie-videos")?.state).toMatchObject({ count: 2 });
    expect(metric("requests_started", "tv-videos")?.state).toMatchObject({ count: 1 });
    expect(metric("video_overlaps", "movie-videos")?.state).toMatchObject({ count: 1 });
    expect(metric("video_overlaps", "tv-videos")).toBeUndefined();
    expect(metric("requests_active", "total")?.state).toEqual({ value: 11 });
    const aborted = new Promise<void>((resolve) =>
      upstreamSignal.addEventListener("abort", () => resolve(), { once: true }),
    );
    controller.abort();
    expect(await rail).toHaveProperty("name", "AbortError");
    await aborted;
  } finally {
    controller.abort();
    release.resolve();
    await Promise.all([rail, film, series]);
  }
  expect(await readRpcSuccess(await film)).toMatchObject({ film: { id: movieId } });
  expect(await readRpcSuccess(await series)).toMatchObject({ show: { id: movieId } });
  expect(metric("requests_active", "movie-videos")?.state).toEqual({ value: 0 });
  expect(metric("requests_active", "tv-videos")?.state).toEqual({ value: 0 });
  expect(metric("requests_active", "total")?.state).toEqual({ value: 0 });
  expect(metric("requests_peak_active", "total")?.state).toEqual({ value: 11 });
  expect(frequencies("request_outcomes", "movie-videos")).toEqual({ success: 1, interrupted: 1 });
  expect(await readRpcSuccess(await post("Discovery", trailers))).toMatchObject({ items: [] });
  expect(metric("video_overlaps", "movie-videos")?.state).toMatchObject({ count: 1 });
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
    const response = await post("Film", filmInput);
    expect(await response.json()).toEqual([
      {
        _tag: "Exit",
        requestId: 0,
        exit: { _tag: "Failure", cause: [{ _tag: "Fail", error: { _tag: "MediaUnavailable" } }] },
      },
    ]);
  }
  expect(frequencies("request_outcomes", "movie-details")).toEqual({
    throttled: 1,
    "http-error": 1,
    "invalid-response": 2,
    "transport-error": 1,
  });
  expect(frequencies("http_status_class", "movie-details")).toEqual({
    "2xx": 2,
    "4xx": 1,
    "5xx": 1,
  });
  expect(metric("requests_active", "total")?.state).toEqual({ value: 0 });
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
  fixture(
    () =>
      new Response(
        new ReadableStream({
          async start(controller) {
            await body.promise;
            controller.close();
          },
        }),
      ),
  );
  try {
    const response = await post("Discovery", { section: "trending", category: "week" });
    expect(await response.json()).toMatchObject([
      { exit: { _tag: "Failure", cause: [{ error: { _tag: "MediaUnavailable" } }] } },
    ]);
    expect(frequencies("http_status_class", "trending-week")).toEqual({ "2xx": 1 });
    expect(frequencies("request_outcomes", "trending-week")).toEqual({ timeout: 1 });
    expect(metric("requests_active", "total")?.state).toEqual({ value: 0 });
    const duration = metric("request_duration_ms", "trending-week");
    if (duration?.type !== "Histogram") throw new Error("Expected a duration histogram");
    expect(duration.state.min).toBeGreaterThanOrEqual(4900);
  } finally {
    body.resolve();
  }
}, 8000);

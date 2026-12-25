import { ConfigProvider, Context, Effect, Layer, Logger, Metric, Schema } from "effect";
import { FetchHttpClient, HttpRouter } from "effect/http";
import { MediaRpc } from "../modules/media-rpc/main";

const trailer = {
  key: "AbCdEfGhI_1",
  name: "Fixture trailer",
  type: "Trailer",
  site: "YouTube",
  official: true,
  published_at: "2026-12-01",
};
const slowIds = new Set([1, 5, 9, 13, 17]);
const titleIds = Array.from({ length: 20 }, (_, index) => index + 1);

interface UpstreamCall {
  readonly key: string;
  readonly delayMs: number;
  readonly videos: boolean;
  readonly respond: () => Response;
}

interface DelayProfile {
  readonly slowMs: number;
  readonly late429?: true;
}

function listResponse(path: string) {
  switch (path) {
    case "/3/movie/popular":
      return Response.json({ results: titleIds.map((id) => ({ id, title: `Movie ${id}` })) });
    case "/3/tv/on_the_air":
      return Response.json({ results: titleIds.map((id) => ({ id, name: `Show ${id}` })) });
    case "/3/trending/all/week":
    case "/3/trending/all/day":
      return Response.json({ results: [{ id: 1, title: "Movie 1", media_type: "movie" }] });
    case "/3/discover/movie":
      return Response.json({ results: [{ id: 1, title: "Movie 1" }] });
  }
}

interface DetailResponseInput {
  kind: string;
  id: number;
  part: string | undefined;
}

function detailResponse(input: DetailResponseInput) {
  const { kind, id, part } = input;
  switch (part) {
    case undefined:
      return Response.json(
        kind === "movie" ? { id, title: `Movie ${id}` } : { id, name: `Show ${id}` },
      );
    case "credits":
    case "aggregate_credits":
      return Response.json({ cast: [], crew: [] });
    case "watch/providers":
      return Response.json({ results: {} });
    case "release_dates":
    case "content_ratings":
      return Response.json({ results: [] });
    default:
      throw new Error("Unexpected title endpoint");
  }
}

interface CallInput {
  url: URL;
  profile: DelayProfile;
}

function call(input: CallInput): UpstreamCall {
  const {
    url,
    profile: { slowMs, late429 },
  } = input;
  if (url.hostname !== "api.themoviedb.org") throw new Error("Unexpected upstream provider");
  const { pathname } = url;
  const [, kind, rawId, part] = /^\/3\/(movie|tv)\/(\d+)(?:\/(.+))?$/.exec(pathname) ?? [];
  if (!kind || !rawId) {
    const list = listResponse(pathname);
    if (!list) throw new Error("Unexpected list endpoint");
    return { key: pathname, delayMs: 0, videos: false, respond: () => list };
  }
  const id = Number(rawId);
  if (part !== "videos") {
    return {
      key: pathname,
      delayMs: 100,
      videos: false,
      respond: () => detailResponse({ kind, id, part }),
    };
  }
  if (url.searchParams.get("language") !== "en-US") throw new Error("Expected English videos");
  const throttled = late429 === true && kind === "movie" && id === 1;
  return {
    key: `${pathname}:en-US`,
    delayMs: throttled ? 950 : slowIds.has(id) ? slowMs : 100,
    videos: true,
    respond: () =>
      throttled ? new Response(null, { status: 429 }) : Response.json({ results: [trailer] }),
  };
}

interface WaitInput {
  ms: number;
  signal: AbortSignal | null | undefined;
}

async function wait(input: WaitInput) {
  const { ms, signal } = input;
  signal?.throwIfAborted();
  if (ms === 0) return;
  await Effect.runPromise(Effect.sleep(ms), signal ? { signal } : undefined);
}

function peakStartsPerSecond(starts: readonly number[]) {
  let left = 0;
  let peak = 0;
  for (const [right, at] of starts.entries()) {
    while (at - (starts[left] ?? at) >= 1000) left += 1;
    peak = Math.max(peak, right - left + 1);
  }
  return peak;
}

export function discoveryUpstream(profile: DelayProfile) {
  const starts: number[] = [];
  const byVideoKey = new Map<string, number>();
  const activeByVideoKey = new Map<string, number>();
  let active = 0;
  let peakActive = 0;
  let duplicateOverlaps = 0;
  let throttles = 0;
  let startsAtFirst429: number | null = null;
  let videoStartsAtFirst429: number | null = null;
  let videoStarts = 0;
  let aborted = 0;
  let unexpected = 0;

  function startVideo(key: string) {
    videoStarts += 1;
    byVideoKey.set(key, (byVideoKey.get(key) ?? 0) + 1);
    const overlapping = activeByVideoKey.get(key) ?? 0;
    if (overlapping > 0) duplicateOverlaps += 1;
    activeByVideoKey.set(key, overlapping + 1);
  }

  function finishVideo(key: string) {
    const remaining = (activeByVideoKey.get(key) ?? 1) - 1;
    if (remaining === 0) activeByVideoKey.delete(key);
    else activeByVideoKey.set(key, remaining);
  }

  const fetch: typeof globalThis.fetch = Object.assign(
    async (input: string | URL | Request, init?: RequestInit) => {
      const url = new URL(input instanceof Request ? input.url : input);
      const signal = init?.signal ?? (input instanceof Request ? input.signal : undefined);
      const work = call({ url, profile });
      starts.push(performance.now());
      active += 1;
      peakActive = Math.max(peakActive, active);
      if (work.videos) startVideo(work.key);
      try {
        await wait({ ms: work.delayMs, signal });
        const response = work.respond();
        if (response.status === 429) {
          throttles += 1;
          startsAtFirst429 ??= starts.length;
          videoStartsAtFirst429 ??= videoStarts;
        }
        return response;
      } catch (error) {
        if (signal?.aborted) aborted += 1;
        else unexpected += 1;
        throw error;
      } finally {
        active -= 1;
        if (work.videos) finishVideo(work.key);
      }
    },
    { preconnect: globalThis.fetch.preconnect },
  );

  function collect() {
    if (active !== 0 || unexpected !== 0) throw new Error("Fixture did not finish cleanly");
    const duplicateVideoKeys = [...byVideoKey.values()].filter((count) => count > 1).length;
    const result = {
      starts: starts.length,
      videoStarts,
      peakStartsPerSecond: peakStartsPerSecond(starts),
      peakActive,
      duplicateVideoKeys,
      duplicateVideoReads: videoStarts - byVideoKey.size,
      duplicateOverlaps,
      startsAtFirst429,
      videoStartsAtFirst429,
      throttles,
      aborted,
    };
    starts.length = 0;
    byVideoKey.clear();
    peakActive = 0;
    duplicateOverlaps = 0;
    throttles = 0;
    startsAtFirst429 = null;
    videoStartsAtFirst429 = null;
    videoStarts = 0;
    aborted = 0;
    return result;
  }

  return { fetch, collect };
}

const timeoutWarning = Schema.is(
  Schema.Tuple([
    Schema.Literals(["Discovery unavailable", "Film unavailable", "Show unavailable"]),
    Schema.Struct({ reason: Schema.Literal("timeout") }),
  ]),
);

export function discoveryRpc(fetch: typeof globalThis.fetch) {
  const config = ConfigProvider.layer(
    ConfigProvider.fromUnknown({ TMDB_API_ACCESS_TOKEN: "fixture-only" }),
  );
  const registry: Metric.MetricRegistry = new Map();
  const context = Context.make(Metric.MetricRegistry, registry);
  let railTimeouts = 0;
  let detailTimeouts = 0;
  const logger = Logger.make(({ message }) => {
    if (!timeoutWarning(message)) return;
    if (message[0] === "Discovery unavailable") railTimeouts += 1;
    else detailTimeouts += 1;
  });
  const rpc = HttpRouter.toWebHandler(
    MediaRpc.layer.pipe(
      Layer.provideMerge([
        config,
        Layer.succeed(FetchHttpClient.Fetch, fetch),
        Layer.succeed(Metric.MetricRegistry, registry),
        Logger.layer([logger]),
      ]),
    ),
    { disableLogger: true },
  );
  return {
    ...rpc,
    collectTimeouts() {
      let reads = 0;
      for (const { id, type, state } of Metric.snapshotUnsafe(context)) {
        if (id === "tmdb_request_outcomes" && type === "Frequency") {
          reads += state.occurrences.get("timeout") ?? 0;
        }
      }
      const timeouts = { reads, rails: railTimeouts, details: detailTimeouts };
      registry.clear();
      railTimeouts = 0;
      detailTimeouts = 0;
      return timeouts;
    },
  };
}

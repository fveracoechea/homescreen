import {
  DiscoveryOutput,
  FilmOutput,
  MediaRpcs,
  MediaUnavailable,
  ShowOutput,
} from "@homescreen/contracts/media/main";
import { Schema } from "effect";
import { discoveryRpc, discoveryUpstream } from "./discovery-upstream";

type Work =
  | { readonly tag: "Discovery"; readonly category: "popular" | "tv"; readonly atMs: number }
  | { readonly tag: "Film" | "Show"; readonly id: number; readonly atMs: number };

interface Scenario {
  readonly name: string;
  readonly slowMs: number;
  readonly work: readonly Work[];
  readonly replay?: true;
  readonly late429?: true;
  readonly peakStartsBudget: number;
}

const popularRail = { tag: "Discovery", category: "popular", atMs: 0 } satisfies Work;
const overlap = [
  popularRail,
  { tag: "Film", id: 1, atMs: 40 },
  { tag: "Show", id: 1, atMs: 60 },
] satisfies Work[];
const scenarios: readonly Scenario[] = [
  { name: "single-uniform", work: [popularRail], slowMs: 100, peakStartsBudget: 21 },
  { name: "single-skew-1000", work: [popularRail], slowMs: 1000, peakStartsBudget: 21 },
  { name: "single-skew-1800", work: [popularRail], slowMs: 1800, peakStartsBudget: 21 },
  {
    name: "detail-alone",
    work: [{ tag: "Film", id: 1, atMs: 0 }],
    slowMs: 100,
    peakStartsBudget: 5,
  },
  {
    name: "staggered-distinct",
    work: [
      popularRail,
      { tag: "Discovery", category: "tv", atMs: 150 },
      { tag: "Film", id: 42, atMs: 300 },
    ],
    slowMs: 1000,
    peakStartsBudget: 32,
  },
  { name: "detail-overlap", work: overlap, slowMs: 100, replay: true, peakStartsBudget: 31 },
  { name: "delayed-429", work: [popularRail], slowMs: 100, late429: true, peakStartsBudget: 21 },
  {
    name: "delayed-429-overlap",
    work: [popularRail, { tag: "Film", id: 42, atMs: 40 }, { tag: "Show", id: 1, atMs: 60 }],
    slowMs: 100,
    late429: true,
    peakStartsBudget: 31,
  },
];

const decodeExit = Schema.decodeUnknownSync(
  Schema.Tuple([
    Schema.TaggedStruct("Exit", {
      requestId: Schema.Literal(0),
      exit: Schema.Union([
        Schema.TaggedStruct("Success", { value: Schema.Unknown }),
        Schema.TaggedStruct("Failure", {
          cause: Schema.Tuple([Schema.TaggedStruct("Fail", { error: MediaUnavailable })]),
        }),
      ]),
    }),
  ]),
);
const decodeRail = Schema.decodeUnknownSync(DiscoveryOutput);
const decodeFilm = Schema.decodeUnknownSync(FilmOutput);
const decodeShow = Schema.decodeUnknownSync(ShowOutput);
type Handler = ReturnType<typeof discoveryRpc>["handler"];

interface IssueInput {
  handler: Handler;
  work: Work;
  began: number;
}

async function issue(input: IssueInput) {
  const { handler, work, began } = input;
  if (work.atMs > 0) await Bun.sleep(work.atMs);
  const { tag } = work;
  const payload =
    tag === "Discovery"
      ? { section: "trailers", category: work.category }
      : { id: tag === "Film" ? String(work.id) : work.id };
  const requestedAt = performance.now();
  const response = await handler(
    new Request(`http://localhost${MediaRpcs.path}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ _tag: "Request", id: 0, tag, payload, headers: [] }),
    }),
  );
  if (response.status !== 200) throw new Error(`${tag}: unexpected HTTP status ${response.status}`);
  const [reply] = decodeExit(await response.json());
  const ended = performance.now();
  const success = reply.exit._tag === "Success";
  if (reply.exit._tag === "Success") {
    const value = reply.exit.value;
    if (tag === "Discovery") {
      const { items } = decodeRail(value);
      if (
        items.length !== 20 ||
        !items.every((item, index) => item.id === index + 1 && item.trailer)
      )
        throw new Error("Expected a complete, ordered Trailer rail");
    } else {
      const id = tag === "Film" ? decodeFilm(value).film.id : decodeShow(value).show.id;
      if (id !== work.id) throw new Error("Expected the requested title");
    }
  }
  return { tag, success, elapsedMs: ended - requestedAt, readyAtMs: ended - began };
}

async function replay(scenario: Scenario) {
  const upstream = discoveryUpstream(scenario);
  const rpc = discoveryRpc(upstream.fetch);
  async function cohort(cache: "cold" | "warm") {
    const began = performance.now();
    const replies = await Promise.all(
      scenario.work.map((work) => issue({ handler: rpc.handler, work, began })),
    );
    return { cache, replies, traffic: upstream.collect(), timeouts: rpc.collectTimeouts() };
  }

  try {
    await rpc.ready();
    const cold = await cohort("cold");
    if (!scenario.replay) return [cold];
    return [cold, await cohort("warm")];
  } finally {
    await rpc.dispose();
  }
}

type Sample = Awaited<ReturnType<typeof replay>>[number];

function p95(values: readonly number[]) {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const nearestRank = sorted[Math.ceil(0.95 * sorted.length) - 1];
  return nearestRank === undefined ? null : Math.round(nearestRank * 10) / 10;
}

interface LatencyInput {
  replies: Sample["replies"];
  timeouts: number;
}

function latency(input: LatencyInput) {
  const { replies, timeouts } = input;
  const succeeded = replies.filter(({ success }) => success);
  const failed = replies.filter(({ success }) => !success);
  return {
    successfulReplies: succeeded.length,
    failedReplies: failed.length,
    successP95Ms: p95(succeeded.map(({ elapsedMs }) => elapsedMs)),
    failureP95Ms: p95(failed.map(({ elapsedMs }) => elapsedMs)),
    timeouts,
    timeoutRate: replies.length > 0 ? timeouts / replies.length : null,
  };
}

const maxLateVideoStarts = 8;

interface AggregateInput {
  scenario: Scenario;
  samples: readonly Sample[];
}

function aggregates(input: AggregateInput) {
  const { scenario, samples } = input;
  const replies = samples.flatMap((sample) => sample.replies);
  const traffic = samples.map((sample) => sample.traffic);
  const maximum = (metric: (entry: Sample["traffic"]) => number) =>
    Math.max(...traffic.map(metric));
  const sum = (metric: (entry: Sample["traffic"]) => number) =>
    traffic.reduce((total, entry) => total + metric(entry), 0);
  const firstRails = samples.flatMap(({ replies }) => {
    const ready = replies.filter(({ tag, success }) => tag === "Discovery" && success);
    return ready.length > 0 ? [Math.min(...ready.map(({ readyAtMs }) => readyAtMs))] : [];
  });
  const peakStartsPerSecond = maximum(({ peakStartsPerSecond }) => peakStartsPerSecond);
  const lateVideoStarts = maximum(({ videoStartsAtFirst429 }) => videoStartsAtFirst429 ?? 0);
  const throttles = sum(({ throttles }) => throttles);
  const timeouts = samples.reduce(
    (totals, { timeouts }) => ({
      reads: totals.reads + timeouts.reads,
      rails: totals.rails + timeouts.rails,
      details: totals.details + timeouts.details,
    }),
    { reads: 0, rails: 0, details: 0 },
  );
  const starts = sum(({ starts }) => starts);
  return {
    cohorts: samples.length,
    firstRenderableRailP95Ms: p95(firstRails),
    cohortsWithARail: firstRails.length,
    rail: latency({
      replies: replies.filter(({ tag }) => tag === "Discovery"),
      timeouts: timeouts.rails,
    }),
    detail: latency({
      replies: replies.filter(({ tag }) => tag !== "Discovery"),
      timeouts: timeouts.details,
    }),
    upstream: {
      sumStarts: starts,
      sumVideoStarts: sum(({ videoStarts }) => videoStarts),
      peakStartsPerSecond,
      peakActive: maximum(({ peakActive }) => peakActive),
      sumDuplicateVideoKeys: sum(({ duplicateVideoKeys }) => duplicateVideoKeys),
      sumDuplicateVideoReads: sum(({ duplicateVideoReads }) => duplicateVideoReads),
      sumOverlappingVideoReads: sum(({ duplicateOverlaps }) => duplicateOverlaps),
      maxStartsAtFirst429: maximum(({ startsAtFirst429 }) => startsAtFirst429 ?? 0),
      maxVideoStartsAtFirst429: lateVideoStarts,
      sum429s: throttles,
      sumAborted: sum(({ aborted }) => aborted),
      timeouts: timeouts.reads,
      timeoutRate: starts > 0 ? timeouts.reads / starts : null,
    },
    withinTrafficBudget:
      peakStartsPerSecond <= scenario.peakStartsBudget &&
      lateVideoStarts <= maxLateVideoStarts &&
      throttles === (scenario.late429 ? samples.length : 0),
  };
}

const names = scenarios.map(({ name }) => name);
const Args = Schema.Tuple([
  Schema.optionalKey(
    Schema.NumberFromString.check(Schema.isInt(), Schema.isBetween({ minimum: 1, maximum: 100 })),
  ),
  Schema.optionalKey(Schema.Literals(names)),
]);
const parsed = Schema.decodeUnknownOption(Args)(Bun.argv.slice(2));
if (parsed._tag === "None")
  throw new Error(
    `Usage: bun apps/server/src/benchmarks/discovery.ts [cohorts 1–100] [${names.join("|")}]`,
  );
const [cohortCount = 20, selection] = parsed.value;
const selected = scenarios.filter(({ name }) => selection === undefined || name === selection);

const revision = Bun.spawnSync(["git", "rev-parse", "HEAD"]);
const status = Bun.spawnSync(["git", "status", "--porcelain"]);
if (revision.exitCode !== 0 || status.exitCode !== 0) throw new Error("Expected a Git checkout");

for (const scenario of selected) {
  const cold: Sample[] = [];
  const warm: Sample[] = [];
  for (let sample = 0; sample < cohortCount; sample++) {
    const [first, second] = await replay(scenario);
    if (first) cold.push(first);
    if (second) warm.push(second);
  }
  const row = {
    revision: revision.stdout.toString().trim(),
    dirty: status.stdout.length > 0,
    runtime: `Bun ${Bun.version}; ${process.platform}/${process.arch}`,
    fixture: "discovery-v2",
    boundary: "in-process Media RPC with fake upstream fetch; wall clock",
    percentile: "nearest rank ceil(0.95*n); success and failure separate",
    scenario,
    budgets: {
      maxStartsInAny1000ms: scenario.peakStartsBudget,
      maxVideoStartsAtFirst429: maxLateVideoStarts,
    },
    cold: aggregates({ scenario, samples: cold }),
    warm: warm.length > 0 ? aggregates({ scenario, samples: warm }) : null,
  };
  await Bun.write(Bun.stdout, `${JSON.stringify(row)}\n`);
}

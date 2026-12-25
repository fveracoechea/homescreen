import { Cause, Clock, Config, Context, Effect, Exit, Metric, Option, Schema } from "effect";
import { classifyProviderFailure } from "./failure";

type ReadFailure = Parameters<typeof classifyProviderFailure>[0];

function outcome(exit: Exit.Exit<unknown, ReadFailure>) {
  if (Exit.isSuccess(exit)) return "success";
  if (Cause.hasDies(exit.cause)) return "defect";
  const error = Cause.findErrorOption(exit.cause);
  if (Option.isNone(error)) return "interrupted";
  const failure = classifyProviderFailure(error.value);
  if (!failure) return "defect";
  const { reason, status } = failure;
  switch (reason) {
    case "provider-rejection":
      return status === 429 ? "throttled" : "http-error";
    case "http-client":
      return "transport-error";
    case "invalid-response":
    case "timeout":
      return reason;
  }
}

function statusClass(status: number) {
  const hundreds = Math.trunc(status / 100);
  return hundreds >= 1 && hundreds <= 5 ? `${hundreds}xx` : "other";
}

interface MeasuredRead<Operation, A, E extends ReadFailure> {
  readonly operation: Operation;
  readonly request: (recordStatus: (status: number) => Effect.Effect<void>) => Effect.Effect<A, E>;
  readonly videoKey?: string | undefined;
}

interface ProviderMetrics {
  readonly prefix: "tmdb" | "open_meteo";
  readonly report: string;
  readonly intervalSetting: string;
  readonly trackVideoOverlap?: boolean;
}

export function makeReadMetrics<Operation extends string>(input: ProviderMetrics) {
  const { prefix, report, intervalSetting, trackVideoOverlap } = input;
  const started = Metric.counter(`${prefix}_requests_started`, { incremental: true });
  const active = Metric.gauge(`${prefix}_requests_active`);
  const peak = Metric.gauge(`${prefix}_requests_peak_active`);
  const videos = trackVideoOverlap
    ? {
        overlaps: Metric.counter(`${prefix}_video_overlaps`, { incremental: true }),
        active: new Map<string, number>(),
      }
    : undefined;
  const outcomes = Metric.frequency(`${prefix}_request_outcomes`);
  const httpStatus = Metric.frequency(`${prefix}_http_status_class`);
  const duration = Metric.histogram(`${prefix}_request_duration_ms`, {
    boundaries: [5, 10, 25, 50, 100, 200, 350, 500, 750, 1000, 1500, 2000, 3500, 5000],
  });
  const metricIds = new Set(
    [started, active, peak, outcomes, httpStatus, duration].map(({ id }) => id),
  );
  if (videos) metricIds.add(videos.overlaps.id);

  const logSnapshot = Effect.gen(function* () {
    const registry = yield* Metric.MetricRegistry;
    const provider = new Map([...registry].filter(([, series]) => metricIds.has(series.id)));
    if (provider.size === 0) return;
    const dump = yield* Metric.dump.pipe(Effect.provideService(Metric.MetricRegistry, provider));
    yield* Effect.logInfo(report, dump);
  });

  const startReporting = Effect.gen(function* () {
    const interval = yield* Config.option(
      Config.schema(Schema.Int.check(Schema.isGreaterThanOrEqualTo(100)), intervalSetting),
    );
    if (Option.isSome(interval)) {
      yield* logSnapshot.pipe(Effect.delay(interval.value), Effect.forever, Effect.forkScoped);
    }
  });

  function start(context: Context.Context<never>) {
    active.modifyUnsafe(1, context);
    peak.updateUnsafe(
      Math.max(peak.valueUnsafe(context).value, active.valueUnsafe(context).value),
      context,
    );
  }

  function measure<A, E extends ReadFailure>(input: MeasuredRead<Operation, A, E>) {
    const { operation, request, videoKey } = input;
    return Effect.uninterruptibleMask((restore) =>
      Effect.gen(function* () {
        const registry = yield* Metric.MetricRegistry;
        const base = Context.make(Metric.MetricRegistry, registry);
        const perOperation = Context.add(base, Metric.CurrentMetricAttributes, { operation });
        const total = Context.add(base, Metric.CurrentMetricAttributes, { operation: "total" });
        const clock = yield* Clock.Clock;
        const began = clock.monotonicTimeNanosUnsafe();
        started.updateUnsafe(1, perOperation);
        start(perOperation);
        start(total);
        if (videos && videoKey !== undefined) {
          const inFlight = videos.active.get(videoKey) ?? 0;
          if (inFlight > 0) videos.overlaps.updateUnsafe(1, perOperation);
          videos.active.set(videoKey, inFlight + 1);
        }

        const read = Effect.suspend(() =>
          request((status) =>
            Effect.sync(() => httpStatus.updateUnsafe(statusClass(status), perOperation)),
          ),
        );
        return yield* restore(read).pipe(
          Effect.onExit((exit) =>
            Effect.sync(() => {
              active.modifyUnsafe(-1, perOperation);
              active.modifyUnsafe(-1, total);
              duration.updateUnsafe(
                Number(clock.monotonicTimeNanosUnsafe() - began) / 1_000_000,
                perOperation,
              );
              outcomes.updateUnsafe(outcome(exit), perOperation);
              if (videos && videoKey !== undefined) {
                const remaining = (videos.active.get(videoKey) ?? 1) - 1;
                if (remaining === 0) videos.active.delete(videoKey);
                else videos.active.set(videoKey, remaining);
              }
            }),
          ),
        );
      }),
    );
  }

  return { measure, startReporting };
}

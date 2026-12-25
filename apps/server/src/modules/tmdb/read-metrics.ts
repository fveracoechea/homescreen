import { Cause, Clock, Config, Context, Effect, Exit, Metric, Option, Schema } from "effect";
import type { HttpClientError } from "effect/http";

const started = Metric.counter("tmdb_requests_started", { incremental: true });
const active = Metric.gauge("tmdb_requests_active");
const peak = Metric.gauge("tmdb_requests_peak_active");
const overlaps = Metric.counter("tmdb_video_overlaps", { incremental: true });
const outcomes = Metric.frequency("tmdb_request_outcomes");
const httpStatus = Metric.frequency("tmdb_http_status_class");
const duration = Metric.histogram("tmdb_request_duration_ms", {
  boundaries: [5, 10, 25, 50, 100, 200, 350, 500, 750, 1000, 1500, 2000, 3500, 5000],
});
const metricIds = new Set(
  [started, active, peak, overlaps, outcomes, httpStatus, duration].map(({ id }) => id),
);

const logSnapshot = Effect.gen(function* () {
  const registry = yield* Metric.MetricRegistry;
  const tmdb = new Map([...registry].filter(([, series]) => metricIds.has(series.id)));
  if (tmdb.size === 0) return;
  const report = yield* Metric.dump.pipe(Effect.provideService(Metric.MetricRegistry, tmdb));
  yield* Effect.logInfo("TMDB metrics", report);
});

export const startReadMetricsReporting = Effect.gen(function* () {
  const interval = yield* Config.option(
    Config.schema(
      Schema.Int.check(Schema.isGreaterThanOrEqualTo(100)),
      "TMDB_METRICS_LOG_INTERVAL_MS",
    ),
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

type ReadFailure = Cause.TimeoutError | Schema.SchemaError | HttpClientError.HttpClientError;

function outcome(exit: Exit.Exit<unknown, ReadFailure>) {
  if (Exit.isSuccess(exit)) return "success";
  if (Cause.hasDies(exit.cause)) return "defect";
  const error = Cause.findErrorOption(exit.cause);
  if (Option.isNone(error)) return "interrupted";
  switch (error.value._tag) {
    case "TimeoutError":
      return "timeout";
    case "SchemaError":
      return "invalid-response";
    case "HttpClientError": {
      const reason = error.value.reason;
      switch (reason._tag) {
        case "StatusCodeError":
          return reason.response.status === 429 ? "throttled" : "http-error";
        case "DecodeError":
        case "EmptyBodyError":
          return "invalid-response";
        case "EncodeError":
        case "InvalidUrlError":
        case "TransportError":
          return "transport-error";
      }
    }
  }
}

function statusClass(status: number) {
  const hundreds = Math.trunc(status / 100);
  return hundreds >= 1 && hundreds <= 5 ? `${hundreds}xx` : "other";
}

interface MeasuredRead<A, E extends ReadFailure> {
  readonly operation: string;
  readonly request: (recordStatus: (status: number) => Effect.Effect<void>) => Effect.Effect<A, E>;
  readonly videoKey: string | undefined;
}

export function makeReadMetrics() {
  const activeVideos = new Map<string, number>();
  return <A, E extends ReadFailure>({ operation, request, videoKey }: MeasuredRead<A, E>) =>
    Effect.uninterruptibleMask((restore) =>
      Effect.gen(function* () {
        const registry = yield* Metric.MetricRegistry;
        const base = Context.make(Metric.MetricRegistry, registry);
        const perOperation = Context.add(base, Metric.CurrentMetricAttributes, { operation });
        const total = Context.add(base, Metric.CurrentMetricAttributes, { operation: "total" });
        const clock = yield* Clock.Clock;
        const began = clock.currentTimeNanosUnsafe();
        started.updateUnsafe(1, perOperation);
        start(perOperation);
        start(total);
        if (videoKey !== undefined) {
          const inFlight = activeVideos.get(videoKey) ?? 0;
          if (inFlight > 0) overlaps.updateUnsafe(1, perOperation);
          activeVideos.set(videoKey, inFlight + 1);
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
                Number(clock.currentTimeNanosUnsafe() - began) / 1_000_000,
                perOperation,
              );
              outcomes.updateUnsafe(outcome(exit), perOperation);
              if (videoKey !== undefined) {
                const remaining = (activeVideos.get(videoKey) ?? 1) - 1;
                if (remaining === 0) activeVideos.delete(videoKey);
                else activeVideos.set(videoKey, remaining);
              }
            }),
          ),
        );
      }),
    );
}

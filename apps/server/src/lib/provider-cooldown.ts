import { Clock, Duration, Effect, Result } from "effect";
import { Headers, type HttpClientResponse } from "effect/http";

export function makeProviderCooldown() {
  let cooldown: { until: bigint; status: number } | undefined;

  const check = Effect.gen(function* () {
    const now = yield* Clock.monotonicTimeNanos;
    if (cooldown && now < cooldown.until) {
      return yield* Effect.fail({ reason: "provider-cooldown" as const, status: cooldown.status });
    }
  });

  const observe = Effect.fnUntraced(function* (response: HttpClientResponse.HttpClientResponse) {
    const { status, headers } = response;
    const header = headers["retry-after"];
    if ((status !== 429 && status !== 503) || header === undefined) return;
    const parsed = Headers.parseRetryAfter(header);
    if (Result.isFailure(parsed)) return;

    const clock = yield* Clock.Clock;
    const now = clock.monotonicTimeNanosUnsafe();
    const delay = Headers.retryAfterDelay(parsed.success, clock.currentTimeMillisUnsafe());
    const next = now + Duration.toNanosUnsafe(delay);
    if (next > now && (!cooldown || next > cooldown.until)) cooldown = { until: next, status };
  });

  return { check, observe };
}

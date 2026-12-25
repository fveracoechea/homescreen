import { MediaRecoveryRetry, MediaRpcs } from "@homescreen/contracts/media/main";
import { Context, Effect } from "effect";
import { HttpServerResponse } from "effect/http";

export interface DiagnosticFailure {
  readonly reason: string;
  readonly status?: number | undefined;
}

const Recovery = Context.Reference<{ retry: boolean } | undefined>(
  "homescreen/modules/media-rpc/Recovery",
  { defaultValue: () => undefined },
);

export function markRecoverable(error: DiagnosticFailure) {
  return Effect.gen(function* () {
    const recovery = yield* Recovery;
    if (!recovery) return;
    const { reason, status = 0 } = error;
    recovery.retry =
      reason === "http-client" ||
      reason === "timeout" ||
      reason === "provider-cooldown" ||
      (reason === "provider-rejection" && (status === 429 || status === 408 || status >= 500));
  });
}

export function withRecoveryHeader<R>(
  handle: Effect.Effect<HttpServerResponse.HttpServerResponse, never, R>,
) {
  return Effect.gen(function* () {
    const recovery = { retry: false };
    const response = yield* Effect.provideService(handle, Recovery, recovery);
    return recovery.retry
      ? HttpServerResponse.setHeader(response, MediaRpcs.recoveryHeader, MediaRecoveryRetry)
      : response;
  });
}

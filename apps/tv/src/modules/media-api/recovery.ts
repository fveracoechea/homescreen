import { MediaNotFound, MediaRpcs, MediaUnavailable } from "@homescreen/contracts/media/main";
import { Context, Effect } from "effect";
import { HttpClientError, type HttpClientResponse } from "effect/http";
import type { RpcClientError } from "effect/rpc/RpcClientError";
import type { QueryState } from "@tanstack/react-query";
import type { InvalidMediaId } from "./errors";

export type DetailQueryError = InvalidMediaId | MediaNotFound | MediaUnavailable;

const Recovery = Context.Reference<{ retry: boolean } | undefined>(
  "homescreen/modules/media-api/Recovery",
  { defaultValue: () => undefined },
);

const recoverableErrors = new WeakSet<MediaUnavailable>();

export function readRecoveryHeader(response: HttpClientResponse.HttpClientResponse) {
  return Effect.gen(function* () {
    const recovery = yield* Recovery;
    if (recovery) recovery.retry = response.headers[MediaRpcs.recoveryHeader] === "retry";
  });
}

function canRecoverTransport(error: RpcClientError) {
  const { reason } = error;
  if (reason._tag !== "HttpError") return false;
  if (reason.cause instanceof HttpClientError.StatusCodeError) {
    const { status } = reason.cause.response;
    return status === 408 || status === 429 || status >= 500;
  }
  return (
    reason.kind === "TransportError" &&
    !(
      reason.cause instanceof HttpClientError.TransportError &&
      reason.cause.cause instanceof Error &&
      reason.cause.cause.name === "AbortError"
    )
  );
}

export function readForQuery<A, R>(
  read: Effect.Effect<A, MediaUnavailable | MediaNotFound | RpcClientError, R>,
) {
  return Effect.suspend(() => {
    const recovery = { retry: false };
    return read.pipe(
      Effect.provideService(Recovery, recovery),
      Effect.catch((error): Effect.Effect<never, MediaNotFound | MediaUnavailable> => {
        if (error._tag === "MediaNotFound") return Effect.fail(error);
        const unavailable = error._tag === "MediaUnavailable" ? error : new MediaUnavailable();
        const retry = error._tag === "RpcClientError" ? canRecoverTransport(error) : recovery.retry;
        if (retry) recoverableErrors.add(unavailable);
        return Effect.fail(unavailable);
      }),
      Effect.catchDefect(() => Effect.fail(new MediaUnavailable())),
    );
  });
}

type ReadState = Pick<QueryState<unknown, unknown>, "status" | "error">;

interface RecoveryInput {
  state: ReadState;
}

export function canRecover(read: RecoveryInput) {
  const { state } = read;
  return (
    state.status === "error" &&
    state.error instanceof MediaUnavailable &&
    recoverableErrors.has(state.error)
  );
}

interface AutomaticReadInput {
  state: ReadState | undefined;
}

export function shouldRead(input: AutomaticReadInput) {
  const { state } = input;
  return state?.status !== "error" || canRecover({ state });
}

import {
  MediaNotFound,
  MediaRecoveryRetry,
  MediaRpcs,
  MediaUnavailable,
  WeatherUnavailable,
} from "@homescreen/contracts/media/main";
import { Context, Effect } from "effect";
import { HttpClientError, type HttpClientResponse } from "effect/http";
import { RpcClientError } from "effect/rpc/RpcClientError";
import type { QueryState } from "@tanstack/react-query";
import type { InvalidMediaId } from "./errors";

export type DetailQueryError = InvalidMediaId | MediaNotFound | MediaUnavailable;

const Recovery = Context.Reference<{ retry: boolean } | undefined>(
  "homescreen/modules/media-api/Recovery",
  { defaultValue: () => undefined },
);

const recoverableErrors = new WeakSet<Error>();

export function readRecoveryHeader(response: HttpClientResponse.HttpClientResponse) {
  return Effect.gen(function* () {
    const recovery = yield* Recovery;
    if (recovery)
      recovery.retry = response.headers[MediaRpcs.recoveryHeader] === MediaRecoveryRetry;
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

interface QueryReadInput<A, E, R> {
  read: Effect.Effect<A, E | RpcClientError, R>;
  unavailable: () => E;
}

function queryRead<A, E extends Error, R>(input: QueryReadInput<A, E, R>) {
  const { read, unavailable } = input;
  return Effect.suspend(() => {
    const recovery = { retry: false };
    return read.pipe(
      Effect.provideService(Recovery, recovery),
      Effect.catch((error) => {
        const failure = error instanceof RpcClientError ? unavailable() : error;
        const retry = error instanceof RpcClientError ? canRecoverTransport(error) : recovery.retry;
        if (retry && !(failure instanceof MediaNotFound)) recoverableErrors.add(failure);
        return Effect.fail(failure);
      }),
      Effect.catchDefect(() => Effect.fail(unavailable())),
    );
  });
}

export function readForQuery<A, R>(
  read: Effect.Effect<A, MediaUnavailable | MediaNotFound | RpcClientError, R>,
) {
  return queryRead({ read, unavailable: () => new MediaUnavailable() });
}

export function readWeatherForQuery<A, R>(
  read: Effect.Effect<A, WeatherUnavailable | RpcClientError, R>,
) {
  return queryRead({ read, unavailable: () => new WeatherUnavailable() });
}

type ReadState = Pick<QueryState<unknown, unknown>, "status" | "error">;

interface RecoveryInput {
  state: ReadState;
}

export function canRecover(read: RecoveryInput) {
  const { state } = read;
  return (
    state.status === "error" && state.error instanceof Error && recoverableErrors.has(state.error)
  );
}

interface AutomaticReadInput {
  state: ReadState | undefined;
}

export function shouldRead(input: AutomaticReadInput) {
  const { state } = input;
  return state?.status !== "error" || canRecover({ state });
}

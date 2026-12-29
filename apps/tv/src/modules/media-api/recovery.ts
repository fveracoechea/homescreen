import {
  MediaRecoveryRetry,
  MediaRpcs,
  MediaUnavailable,
  WeatherUnavailable,
  type MediaNotFound,
} from "@homescreen/contracts/media/main";
import { Context, Effect } from "effect";
import { HttpClientError, type HttpClientResponse } from "effect/http";
import type { RpcClientError } from "effect/rpc/RpcClientError";
import type { QueryState } from "@tanstack/react-query";
import type { InvalidMediaId } from "./errors";

export type DetailQueryError = InvalidMediaId | MediaNotFound | MediaUnavailable;

type QueryFailure = DetailQueryError | WeatherUnavailable;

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

function canRecoverTransport(error: RpcClientError): boolean {
  const { reason } = error;
  if (reason._tag !== "HttpError") return false;
  switch (reason.kind) {
    case "StatusCodeError": {
      if (!(reason.cause instanceof HttpClientError.StatusCodeError)) return false;
      const { status } = reason.cause.response;
      return status === 408 || status === 429 || status >= 500;
    }
    case "TransportError":
      return !(
        reason.cause instanceof HttpClientError.TransportError &&
        reason.cause.cause instanceof Error &&
        reason.cause.cause.name === "AbortError"
      );
    case "DecodeError":
    case "EmptyBodyError":
    case "EncodeError":
    case "InvalidUrlError":
      return false;
  }
}

interface TransientFailureInput {
  error: QueryFailure | RpcClientError;
  retryHeader: boolean;
}

function isTransient(input: TransientFailureInput): boolean {
  const { error, retryHeader } = input;
  switch (error._tag) {
    case "MediaApi.InvalidMediaId":
    case "MediaNotFound":
      return false;
    case "MediaUnavailable":
    case "WeatherUnavailable":
      return retryHeader;
    case "RpcClientError":
      return canRecoverTransport(error);
  }
}

interface QueryReadInput<A, E, U, R> {
  read: Effect.Effect<A, E | RpcClientError, R>;
  unavailable: () => U;
}

function queryRead<A, E extends QueryFailure, U extends QueryFailure, R>(
  input: QueryReadInput<A, E, U, R>,
): Effect.Effect<A, E | U, R> {
  const { read, unavailable } = input;
  return Effect.suspend(() => {
    const recovery = { retry: false };
    return read.pipe(
      Effect.provideService(Recovery, recovery),
      Effect.catch((error) => {
        const failure = error._tag === "RpcClientError" ? unavailable() : error;
        if (isTransient({ error, retryHeader: recovery.retry })) recoverableErrors.add(failure);
        return Effect.fail(failure);
      }),
      Effect.catchDefect(() => Effect.fail(unavailable())),
    );
  });
}

export function readForQuery<A, E extends DetailQueryError, R>(
  read: Effect.Effect<A, E | RpcClientError, R>,
): Effect.Effect<A, E | MediaUnavailable, R> {
  return queryRead({ read, unavailable: () => new MediaUnavailable() });
}

export function readWeatherForQuery<A, R>(
  read: Effect.Effect<A, WeatherUnavailable | RpcClientError, R>,
): Effect.Effect<A, WeatherUnavailable, R> {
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

import { Effect } from "effect";
import { MediaNotFound, MediaUnavailable } from "@homescreen/contracts/media/main";

interface DiagnosticFailure {
  readonly reason: string;
  readonly status?: number | undefined;
}

export function redactRpc<A, E extends DiagnosticFailure, R, Unavailable, Known = never>(
  read: Effect.Effect<A, E, R>,
  procedure: string,
  unavailable: () => Unavailable,
  knownFailure?: (error: E) => Known | undefined,
) {
  return read.pipe(
    Effect.catch(
      Effect.fnUntraced(function* (error: E) {
        const known = knownFailure?.(error);
        if (known !== undefined) return yield* Effect.fail(known);
        const { reason, status } = error;
        yield* Effect.logWarning(
          `${procedure} unavailable`,
          status === undefined ? { reason } : { reason, status },
        );
        return yield* Effect.fail(unavailable());
      }),
    ),
    Effect.catchDefect(
      Effect.fnUntraced(function* () {
        yield* Effect.logError(`${procedure} unavailable: defect`);
        return yield* Effect.fail(unavailable());
      }),
    ),
  );
}

export function redactMedia<A, E extends DiagnosticFailure, R>(
  read: Effect.Effect<A, E, R>,
  procedure: string,
) {
  return redactRpc(read, procedure, () => new MediaUnavailable());
}

export function redactDetail<A, E extends DiagnosticFailure, R>(
  read: Effect.Effect<A, E, R>,
  procedure: "Film" | "Show",
  id: MediaNotFound["id"],
) {
  return redactRpc(
    read,
    procedure,
    () => new MediaUnavailable(),
    ({ reason }) => (reason === "not-found" ? new MediaNotFound({ id }) : undefined),
  );
}

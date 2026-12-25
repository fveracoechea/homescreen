import { Effect } from "effect";
import {
  MediaNotFound,
  MediaUnavailable,
  WeatherUnavailable,
} from "@homescreen/contracts/media/main";
import { markRecoverable, type DiagnosticFailure } from "./recovery";

interface RedactInput<A, E, R, Unavailable, Known> {
  read: Effect.Effect<A, E, R>;
  procedure: string;
  unavailable: () => Unavailable;
  knownFailure?: (error: E) => Known | undefined;
  markRecovery?: boolean;
}

function redactRpc<A, E extends DiagnosticFailure, R, Unavailable, Known = never>(
  input: RedactInput<A, E, R, Unavailable, Known>,
) {
  const { read, procedure, unavailable, knownFailure, markRecovery } = input;
  return read.pipe(
    Effect.catch(
      Effect.fnUntraced(function* (error: E) {
        const known = knownFailure?.(error);
        if (known !== undefined) return yield* Effect.fail(known);
        if (markRecovery) yield* markRecoverable(error);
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

interface MediaReadInput<A, E, R> {
  read: Effect.Effect<A, E, R>;
  procedure: string;
}

export function redactMedia<A, E extends DiagnosticFailure, R>(input: MediaReadInput<A, E, R>) {
  return redactRpc({ ...input, unavailable: () => new MediaUnavailable(), markRecovery: true });
}

interface DetailReadInput<A, E, R> extends MediaReadInput<A, E, R> {
  procedure: "Film" | "Show";
  id: MediaNotFound["id"];
}

export function redactDetail<A, E extends DiagnosticFailure, R>(input: DetailReadInput<A, E, R>) {
  return redactRpc({
    ...input,
    unavailable: () => new MediaUnavailable(),
    markRecovery: true,
    knownFailure: (error: E) =>
      error.reason === "not-found" ? new MediaNotFound({ id: input.id }) : undefined,
  });
}

export function redactWeather<A, E extends DiagnosticFailure, R>(read: Effect.Effect<A, E, R>) {
  return redactRpc({ read, procedure: "Weather", unavailable: () => new WeatherUnavailable() });
}

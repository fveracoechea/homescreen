import { Effect, Layer, type Scope } from "effect";
import { TestClock } from "effect/testing";

interface RunInput<A, E, R, LE> {
  effect: Effect.Effect<A, E, R | TestClock.TestClock | Scope.Scope>;
  layer: Layer.Layer<R, LE>;
  signal?: AbortSignal | undefined;
}

function program<A, E, R, LE>(input: RunInput<A, E, R, LE>) {
  return input.effect.pipe(
    Effect.scoped,
    Effect.provide(Layer.mergeAll(input.layer, TestClock.layer())),
  );
}

function run<A, E, R, LE>(input: RunInput<A, E, R, LE>) {
  return Effect.runPromise(program(input), { signal: input.signal });
}

function runExit<A, E, R, LE>(input: RunInput<A, E, R, LE>) {
  return Effect.runPromiseExit(program(input), { signal: input.signal });
}

export const EffectTest = { run, runExit };

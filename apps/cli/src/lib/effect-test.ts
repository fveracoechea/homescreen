import { Effect, Layer, type Scope } from "effect";
import { TestConsole } from "effect/testing";

interface RunInput<A, E, R, LE> {
  readonly effect: Effect.Effect<A, E, R | TestConsole.TestConsole | Scope.Scope>;
  readonly layer: Layer.Layer<R, LE>;
}

function run<A, E, R, LE>(input: RunInput<A, E, R, LE>) {
  const { effect, layer } = input;
  return Effect.runPromise(
    effect.pipe(Effect.scoped, Effect.provide(Layer.merge(layer, TestConsole.layer))),
  );
}

export const EffectTest = { run };

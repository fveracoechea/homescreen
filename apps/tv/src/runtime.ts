import { Effect, Layer, ManagedRuntime, Stream } from "effect";
import { Env } from "./env";
import { MediaApiService } from "./modules/media-api/main";
import {
  TvHost,
  type HdmiInput,
  type IconRequest,
  type InstalledAppsSnapshot,
} from "./modules/tv-host/main";

export const tvHost = TvHost.select({
  host: globalThis.window,
  allowDemo: Env.mode === "development",
});

const managedRuntime = ManagedRuntime.make(
  Layer.mergeAll(MediaApiService.layer, TvHost.layerFor(tvHost)),
);

type QueryServices = ManagedRuntime.ManagedRuntime.Services<typeof managedRuntime>;

interface QueryRunOptions {
  signal: AbortSignal;
}

export const runtime = {
  context: managedRuntime.context,
  dispose: managedRuntime.dispose,
  runPromise: managedRuntime.runPromise,
  runQuery<A, E>(effect: Effect.Effect<A, E, QueryServices>, options: QueryRunOptions) {
    return managedRuntime.runPromise(effect, options);
  },
};

interface WatchTvAppsInput {
  signal: AbortSignal;
  onSnapshot(this: void, snapshot: InstalledAppsSnapshot): void;
}

export function watchTvApps(input: WatchTvAppsInput) {
  const { signal, onSnapshot } = input;
  return runtime.runPromise(
    Effect.gen(function* () {
      const host = yield* TvHost;
      yield* Stream.runForEach(host.apps, (apps) => Effect.sync(() => onSnapshot(apps)));
    }),
    { signal },
  );
}

interface WatchHdmiInputsInput {
  signal: AbortSignal;
  onSnapshot(this: void, inputs: readonly HdmiInput[]): void;
}

export function watchHdmiInputs(input: WatchHdmiInputsInput) {
  const { signal, onSnapshot } = input;
  return runtime.runPromise(
    Effect.flatMap(TvHost, (host) =>
      Stream.runForEach(host.inputs, (inputs) => Effect.sync(() => onSnapshot(inputs))),
    ),
    { signal },
  );
}

export function readTvAppIcons(requests: readonly IconRequest[]) {
  return runtime.runPromise(Effect.flatMap(TvHost, (host) => host.readIcons(requests)));
}

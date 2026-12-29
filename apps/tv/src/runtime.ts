import { Effect, Layer, ManagedRuntime, Stream } from "effect";
import type { RpcClientError } from "effect/rpc/RpcClientError";
import { Env } from "./env";
import { MediaApi, MediaApiService, type DetailQueryError } from "./modules/media-api/main";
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

export const runtime = ManagedRuntime.make(
  Layer.mergeAll(MediaApiService.layer, TvHost.layerFor(tvHost)),
);

export function runMediaQuery<A>(
  signal: AbortSignal,
  read: () => Generator<
    Effect.Effect<unknown, DetailQueryError | RpcClientError, MediaApiService>,
    A,
    never
  >,
): Promise<A> {
  return runtime.runPromise(MediaApi.readForQuery(Effect.gen(read)), { signal });
}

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

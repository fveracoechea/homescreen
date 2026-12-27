import { Effect, Layer, ManagedRuntime, Stream } from "effect";
import { Env } from "./env";
import { MediaApiService } from "./modules/media-api/main";
import { TvHost, type InstalledAppsSnapshot } from "./modules/tv-host/main";

export const tvHost = TvHost.select({
  host: globalThis.window,
  allowDemo: Env.mode === "development",
});

export const runtime = ManagedRuntime.make(
  Layer.mergeAll(MediaApiService.layer, TvHost.layerFor(tvHost)),
);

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

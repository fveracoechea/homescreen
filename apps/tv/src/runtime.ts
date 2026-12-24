import { Layer, ManagedRuntime } from "effect";
import { Env } from "./env";
import { MediaApiService } from "./modules/media-api/main";
import { TvHost } from "./modules/tv-host/main";

export const tvHost = TvHost.select({
  host: globalThis.window,
  allowDemo: Env.mode === "development",
});

export const runtime = ManagedRuntime.make(
  Layer.mergeAll(MediaApiService.layer, TvHost.layerFor(tvHost)),
);

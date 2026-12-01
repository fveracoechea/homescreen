import { Layer, ManagedRuntime } from "effect";
import { MediaApi } from "./modules/media-api/main";
import { TvHost } from "./modules/tv-host/main";

export const tvHost = TvHost.select(globalThis.window);

export const runtime = ManagedRuntime.make(Layer.mergeAll(MediaApi.layer, TvHost.layerFor(tvHost)));

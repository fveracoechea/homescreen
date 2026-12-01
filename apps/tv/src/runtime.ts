import { ManagedRuntime } from "effect";
import { MediaApi } from "./modules/media-api/main";

export const runtime = ManagedRuntime.make(MediaApi.layer);

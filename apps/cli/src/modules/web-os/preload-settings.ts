import { Schema } from "effect";

export const PreloadTarget = Schema.Literals(["browser", "assistant", "tips"]);

export const preloadSettings = PreloadTarget.literals.flatMap((target) => [
  { target, scope: "persistent", setting: `preloading.${target}.persistent` } as const,
  { target, scope: "runtime", setting: `preloading.${target}.runtime` } as const,
]);

export const PreloadSummaryTarget = Schema.Literals([
  ...PreloadTarget.literals,
  "advertising",
  "brand-shop",
  "store-demo",
  "sync-demo",
  "amazon-echo",
  "google-home",
  "music",
  "photo-video",
  "cheering-tv",
  "live-tv",
]);

export const PreloadSummary = Schema.Struct({
  target: PreloadSummaryTarget,
  control: Schema.Literals(["persistent", "runtime-only", "unsupported", "unknown"]),
  runtimeEnabled: Schema.NullOr(Schema.Boolean),
  persistentAllowed: Schema.NullOr(Schema.Boolean),
  appManagerRunning: Schema.NullOr(Schema.Boolean),
});

export type PreloadSummary = typeof PreloadSummary.Type;

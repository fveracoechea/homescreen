import { Context, Layer, type Effect } from "effect";
import type { InspectionFailed } from "../web-os/main";
import type { SnapshotFailed } from "./errors";
import { make } from "./make";
import type { SnapshotName } from "./schemas";

export { SnapshotName, Workload } from "./schemas";

export interface CaptureInput {
  readonly selection: { readonly action: "save" | "compare"; readonly name: SnapshotName } | null;
  readonly workload: string | null;
  readonly json: boolean;
}

export interface PerformanceShape {
  readonly capture: (
    input: CaptureInput,
  ) => Effect.Effect<string, InspectionFailed | SnapshotFailed>;
}

export class Performance extends Context.Service<Performance, PerformanceShape>()(
  "homescreen/modules/performance/Performance",
) {
  static layerNoDeps(stateRoot: string) {
    return Layer.effect(this, make(stateRoot));
  }
}

import { Schema } from "effect";
import { PerformanceObservation } from "../web-os/main";

export const SnapshotName = Schema.String.check(Schema.isPattern(/^[a-z\d][a-z\d_-]{0,63}$/)).pipe(
  Schema.brand("Performance.SnapshotName"),
);

export type SnapshotName = typeof SnapshotName.Type;

export const Workload = Schema.String.check(Schema.isPattern(/^[a-z\d][a-z\d_-]{0,63}$/));

const Snapshot = Schema.Struct({
  version: Schema.Literal(1),
  capturedAt: Schema.DateTimeUtcFromString,
  workload: Schema.NullOr(Workload),
  observation: PerformanceObservation,
});
export type Snapshot = typeof Snapshot.Type;

export const SnapshotJson = Schema.fromJsonString(Snapshot);

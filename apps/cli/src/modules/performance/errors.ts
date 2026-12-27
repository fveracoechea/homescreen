import { Schema } from "effect";

export class SnapshotFailed extends Schema.TaggedError<
  SnapshotFailed,
  { readonly brand: unique symbol }
>()("Performance.SnapshotFailed", {
  reason: Schema.Literals([
    "missing-baseline",
    "invalid-snapshot",
    "snapshot-exists",
    "storage-unavailable",
  ]),
}) {}

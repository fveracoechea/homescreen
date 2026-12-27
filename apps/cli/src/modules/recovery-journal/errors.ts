import { Schema } from "effect";

export class JournalFailed extends Schema.TaggedError<
  JournalFailed,
  { readonly brand: unique symbol }
>()("RecoveryJournal.JournalFailed", {
  reason: Schema.Literals([
    "storage",
    "locked",
    "invalid-journal",
    "wrong-device",
    "invalid-backup",
    "backup-conflict",
  ]),
}) {}

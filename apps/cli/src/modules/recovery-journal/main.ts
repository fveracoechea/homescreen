import { Context, Layer, type Effect, type Redacted, type Scope } from "effect";
import type { JournalFailed, JournalState, JournalWriter } from "./state";
import { make } from "./storage";

export { JournalFailed, type JournalState, type JournalWriter } from "./state";

interface RecoveryJournalShape {
  readonly read: (
    identity: Redacted.Redacted<string>,
  ) => Effect.Effect<JournalState, JournalFailed>;
  readonly writer: Effect.Effect<
    (identity: Redacted.Redacted<string>) => Effect.Effect<JournalWriter, JournalFailed>,
    JournalFailed,
    Scope.Scope
  >;
}

export class RecoveryJournal extends Context.Service<RecoveryJournal, RecoveryJournalShape>()(
  "@homescreen/cli/recovery-journal/main/RecoveryJournal",
) {
  static layer(directory: string) {
    return Layer.succeed(this, make(directory));
  }
}

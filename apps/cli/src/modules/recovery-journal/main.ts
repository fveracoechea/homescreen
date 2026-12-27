import { Context, Layer, type Effect, type Redacted, type Scope } from "effect";
import type { JournalFailed } from "./errors";
import type { JournalState, JournalWriter, RecoverySettings } from "./state";
import { make } from "./storage";
import { recoverySettingNames } from "./state";
import { changes } from "./transitions";

export { JournalFailed } from "./errors";

export type {
  JournalState,
  JournalWriter,
  RebootBaseline,
  RecoverySettings,
  ReviewedOperation,
} from "./state";

interface RecoveryJournalShape {
  readonly read: (
    identity: Redacted.Redacted<string>,
  ) => Effect.Effect<JournalState, JournalFailed>;
  readonly writer: Effect.Effect<
    (identity: Redacted.Redacted<string>) => Effect.Effect<JournalWriter, JournalFailed>,
    JournalFailed,
    Scope.Scope
  >;
  readonly readBackup: (
    path: string,
    identity: Redacted.Redacted<string>,
  ) => Effect.Effect<RecoverySettings, JournalFailed>;
  readonly exportBackup: (
    path: string,
    identity: Redacted.Redacted<string>,
  ) => Effect.Effect<void, JournalFailed>;
}

export class RecoveryJournal extends Context.Service<RecoveryJournal, RecoveryJournalShape>()(
  "homescreen/modules/recovery-journal/RecoveryJournal",
) {
  static readonly settingNames = recoverySettingNames;

  static readonly changes = changes;

  static layer(directory: string) {
    return Layer.succeed(this, make(directory));
  }
}

import { Schema, type Effect } from "effect";
import { BootId, PromotionalMembership, SettingName, SettingObservation } from "../web-os/main";
import type { JournalFailed } from "./errors";

const Intent = Schema.Struct({
  action: Schema.Literals(["apply", "restore"]),
  before: Schema.Boolean,
  target: Schema.Boolean,
}).check(Schema.makeFilter(({ before, target }) => before !== target));

const RecoveryEntry = Schema.Struct({
  original: Schema.Boolean,
  verified: Schema.NullOr(Schema.Boolean),
  pending: Schema.NullOr(Intent),
}).check(
  Schema.makeFilter(
    ({ original, pending }) => pending?.action !== "restore" || pending.target === original,
  ),
);

const RegionalSettingName = Schema.toEncoded(PromotionalMembership).check(
  Schema.makeFilter((name) => Schema.decodeOption(PromotionalMembership)(name)._tag === "Some"),
);

const ManagedSettingName = Schema.Union([SettingName, RegionalSettingName]);

const Settings = Schema.StructWithRest(
  Schema.Record(SettingName, Schema.optionalKey(RecoveryEntry)),
  [Schema.Record(RegionalSettingName, RecoveryEntry)],
);

const ReviewedSetting = Schema.Struct({
  setting: ManagedSettingName,
  desired: Schema.Boolean,
  required: Schema.Boolean,
  observation: SettingObservation,
});

const Review = Schema.Struct({
  valid: Schema.Boolean,
  deferred: Schema.optionalKey(Schema.Literal(true)),
  settings: Schema.Array(ReviewedSetting).check(
    Schema.makeFilter(
      (settings) => new Set(settings.map(({ setting }) => setting)).size === settings.length,
    ),
  ),
});

const RebootBaseline = Schema.Struct({
  boot: BootId,
  settings: Schema.NonEmptyArray(
    Schema.Struct({ setting: ManagedSettingName, value: Schema.Boolean }),
  ).check(
    Schema.makeFilter(
      (settings) => new Set(settings.map(({ setting }) => setting)).size === settings.length,
    ),
  ),
});

export const LegacyFile = Schema.fromJsonString(
  Schema.Struct({
    version: Schema.Literal(1),
    identity: Schema.NonEmptyString,
    review: Schema.NullOr(Schema.String),
    homePromotion: Schema.NullOr(
      RecoveryEntry.check(
        Schema.makeFilter(({ pending, verified }) => pending !== null || verified !== null),
      ),
    ),
  }),
);

export const JournalFile = Schema.fromJsonString(
  Schema.Struct({
    version: Schema.Literal(2),
    identity: Schema.NonEmptyString,
    review: Schema.NullOr(Review),
    settings: Settings,
    rebootBaseline: Schema.optionalKey(RebootBaseline),
  }),
);

export const RecoveryBackup = Schema.fromJsonString(
  Schema.Struct({
    format: Schema.Literal("homescreen-recovery"),
    version: Schema.Literal(1),
    identity: Schema.NonEmptyString,
    settings: Settings,
  }),
);

export type JournalState = Omit<typeof JournalFile.Type, "version" | "identity">;

export type RebootBaseline = typeof RebootBaseline.Type;

export type ReviewedOperation = typeof ReviewedSetting.Type;

export type RecoverySettings = typeof Settings.Type;

export function recoverySettingNames(settings: RecoverySettings) {
  return Object.keys(settings).filter(Schema.is(ManagedSettingName));
}

export interface JournalWriter {
  readonly state: JournalState;
  readonly save: (state: JournalState) => Effect.Effect<void, JournalFailed>;
}

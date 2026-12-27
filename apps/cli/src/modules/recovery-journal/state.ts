import { Schema, type Effect } from "effect";

export class JournalFailed extends Schema.TaggedError<
  JournalFailed,
  { readonly brand: unique symbol }
>()("RecoveryJournal.JournalFailed", {
  reason: Schema.Literals(["storage", "locked", "invalid-journal", "wrong-device"]),
}) {}

const Intent = Schema.Struct({
  action: Schema.Literals(["apply", "restore"]),
  before: Schema.Boolean,
  target: Schema.Boolean,
}).check(Schema.makeFilter(({ before, target }) => before !== target));

const HomePromotion = Schema.Struct({
  original: Schema.Boolean,
  verified: Schema.NullOr(Schema.Boolean),
  pending: Schema.NullOr(Intent),
}).check(
  Schema.makeFilter(({ original, verified, pending }) => {
    if (!pending) return verified !== null;
    return pending.action !== "restore" || pending.target === original;
  }),
);

export const JournalFile = Schema.fromJsonString(
  Schema.Struct({
    version: Schema.Literal(1),
    identity: Schema.NonEmptyString,
    review: Schema.NullOr(Schema.String),
    homePromotion: Schema.NullOr(HomePromotion),
  }),
);

export type JournalState = Omit<typeof JournalFile.Type, "version" | "identity">;

export interface JournalWriter {
  readonly state: JournalState;
  readonly save: (state: JournalState) => Effect.Effect<void, JournalFailed>;
}

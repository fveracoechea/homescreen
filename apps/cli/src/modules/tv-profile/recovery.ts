import { Effect, Equal, type Scope } from "effect";
import {
  RecoveryJournal,
  type JournalFailed,
  type JournalState,
  type JournalWriter,
} from "../recovery-journal/main";
import {
  WebOs,
  type HomePromotionWriteFailed,
  type InspectionFailed,
  type WebOsDevice,
} from "../web-os/main";
import { ChangeFailed } from "./errors";
import { planProfile, type Plan } from "./plan";
import type { Profile } from "./schemas";

function reviewKey(input: Pick<Plan, "profile" | "observation">) {
  const { profile, observation } = input;
  return JSON.stringify([profile, observation]);
}

function matchesReview(proposed: Plan, state: JournalState) {
  if (state.review === reviewKey(proposed)) return true;
  const pending = state.homePromotion?.pending;
  const { profile, observation, report } = proposed;
  return (
    pending?.action === "apply" &&
    report.operations[0]?.desired === pending.target &&
    observation?.status === "available" &&
    observation.value === pending.target &&
    state.review ===
      reviewKey({ profile, observation: { status: "available", value: pending.before } })
  );
}

export interface RestoreReport {
  readonly current: boolean | null;
  readonly original: boolean | null;
  readonly status: "unmanaged" | "compliant" | "change-required" | "restored";
}

interface Mutation {
  readonly writer: JournalWriter;
  readonly device: WebOsDevice;
  readonly before: boolean;
  readonly target: boolean;
  readonly action: "apply" | "restore";
  readonly verifiedReview: string | null;
}

export const makeRecovery = (plan: (profile: Profile) => Effect.Effect<Plan, InspectionFailed>) =>
  Effect.gen(function* () {
    const webOs = yield* WebOs;
    const journal = yield* RecoveryJournal;

    const observeExpected = Effect.fn("TvProfile.observeExpected")(function* (
      device: WebOsDevice,
      value: boolean,
    ) {
      const observed = yield* webOs.observeHomePromotion;
      return (
        Equal.equals(device, observed.device) &&
        observed.homePromotion.status === "available" &&
        observed.homePromotion.value === value
      );
    });

    const review = Effect.fn("TvProfile.review")(function* (reviewed: Plan) {
      const open = yield* journal.writer;
      const writer = yield* open(reviewed.device);
      yield* writer.save({ ...writer.state, review: reviewKey(reviewed) });
    }, Effect.scoped);

    const mutate = Effect.fn("TvProfile.mutate")(function* (input: Mutation) {
      const { writer, device, before, target, action, verifiedReview } = input;
      const write = webOs.setHomePromotion;
      if (!write) return yield* new ChangeFailed({ reason: "writes-disabled" });
      const previous = writer.state.homePromotion;
      const original = previous?.original ?? before;
      yield* writer.save({
        ...writer.state,
        homePromotion: {
          original,
          verified: previous?.verified ?? null,
          pending: { action, before, target },
        },
      });
      if (!(yield* observeExpected(device, before)))
        return yield* new ChangeFailed({ reason: "unsafe-observation" });
      yield* write({ device, before, value: target });
      if (!(yield* observeExpected(device, target)))
        return yield* new ChangeFailed({ reason: "unverified" });
      yield* writer.save({
        review: verifiedReview,
        homePromotion: { original, verified: target, pending: null },
      });
    });

    const apply = Effect.fn("TvProfile.apply")(function* (profile: Profile) {
      const open = yield* journal.writer;
      const proposed = yield* plan(profile);
      const writer = yield* open(proposed.device);
      const { observation, report } = proposed;
      const operation = report.operations[0];
      const promotion = writer.state.homePromotion;
      const pending = promotion?.pending;
      if (report.blocked) return yield* new ChangeFailed({ reason: "required-setting" });
      if (pending && operation && observation?.status !== "available")
        return yield* new ChangeFailed({ reason: "unsafe-observation" });
      if (!matchesReview(proposed, writer.state))
        return yield* new ChangeFailed({ reason: "review-required" });
      if (!operation || observation?.status !== "available") return report;
      if (observation.value === operation.desired) {
        if (promotion && pending) {
          yield* writer.save({
            review: reviewKey(proposed),
            homePromotion: {
              original: promotion.original,
              verified: observation.value,
              pending: null,
            },
          });
        }
        return report;
      }
      const verified = planProfile({
        profile,
        device: proposed.device,
        observation: { status: "available", value: operation.desired },
      });
      yield* mutate({
        writer,
        device: proposed.device,
        before: observation.value,
        target: operation.desired,
        action: "apply",
        verifiedReview: reviewKey(verified),
      });
      return verified.report;
    }, Effect.scoped);

    const restore = Effect.fn("TvProfile.restore")(function* (
      dryRun: boolean,
    ): Effect.fn.Return<
      RestoreReport,
      InspectionFailed | HomePromotionWriteFailed | JournalFailed | ChangeFailed,
      Scope.Scope
    > {
      const open = dryRun ? null : yield* journal.writer;
      const { device, homePromotion } = yield* webOs.observeHomePromotion;
      const writer = open ? yield* open(device) : null;
      const state = writer?.state ?? (yield* journal.read(device));
      const promotion = state.homePromotion;
      if (!promotion) return { current: null, original: null, status: "unmanaged" };
      if (homePromotion.status !== "available")
        return yield* new ChangeFailed({ reason: "unsafe-observation" });
      const current = homePromotion.value;
      const { original } = promotion;
      if (current === original) {
        if (writer && promotion.pending)
          yield* writer.save({
            review: null,
            homePromotion: { original, verified: current, pending: null },
          });
        return { current, original, status: "compliant" };
      }
      if (!writer) return { current, original, status: "change-required" };
      yield* mutate({
        writer,
        device,
        before: current,
        target: original,
        action: "restore",
        verifiedReview: null,
      });
      return { current, original, status: "restored" };
    }, Effect.scoped);
    return { review, apply, restore };
  });

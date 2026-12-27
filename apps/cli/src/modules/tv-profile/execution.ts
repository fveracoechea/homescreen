import { Effect, Equal, Result, Schema } from "effect";
import type { JournalWriter, ReviewedOperation } from "../recovery-journal/main";
import { SettingName, WebOs, type SettingChange, type WebOsDevice } from "../web-os/main";
import { ChangeFailed, ExecutionFailed, type ExecutionProgress } from "./errors";
import type { Setting } from "./plan";
import { observePromotionalMembership } from "./promotional-apps";
import { settingPath } from "./setting-path";

interface Step {
  readonly setting: Setting;
  readonly before: boolean;
  readonly target: boolean;
}

interface Execution {
  readonly device: WebOsDevice;
  readonly writer: JournalWriter;
  readonly action: "apply" | "restore";
  readonly steps: ReadonlyArray<Step>;
}

type ExecutionStep = Omit<Execution, "steps"> & Step;

const recordVerified = Effect.fn("TvProfile.recordVerified")(function* (step: ExecutionStep) {
  const { writer, setting, action, before, target } = step;
  const { review, settings } = writer.state;
  const entry = settings[setting];
  if (!entry && Schema.is(SettingName)(setting)) return;
  const nextReview =
    action === "apply" && review
      ? {
          ...review,
          settings: review.settings.map((operation): ReviewedOperation =>
            operation.setting === setting
              ? { ...operation, observation: { status: "available", value: target } }
              : operation,
          ),
        }
      : review;
  const pending = entry?.pending;
  const interruptedApply = pending?.action === "apply" && pending.target === target;
  yield* writer.save({
    ...writer.state,
    review: nextReview,
    settings: {
      ...settings,
      [setting]: {
        original: entry?.original ?? before,
        verified: action === "apply" || interruptedApply ? target : (entry?.verified ?? null),
        pending: null,
      },
    },
  });
});

export const makeExecution = Effect.gen(function* () {
  const webOs = yield* WebOs;
  const writeFor = (setting: Setting, change: SettingChange) =>
    Schema.is(SettingName)(setting)
      ? webOs.setSetting?.(setting, change)
      : webOs.setPromotionalMembership?.(setting, change);

  const observe = Effect.fn("TvProfile.observe")(function* (device: WebOsDevice, setting: Setting) {
    if (!Schema.is(SettingName)(setting))
      return yield* observePromotionalMembership(webOs, device, setting);
    const { device: observed, observation } = yield* webOs.observeSetting(setting);
    if (!Equal.equals(device, observed)) return yield* new ChangeFailed({ reason: "conflict" });
    return observation;
  });

  const mutate = Effect.fn("TvProfile.mutate")(function* (
    step: ExecutionStep,
    onStaged: () => void,
  ) {
    const { writer, device, action, setting, before, target } = step;
    const change = { device, before, value: target };
    const write = writeFor(setting, change);
    if (!write) return yield* new ChangeFailed({ reason: "writes-disabled" });
    const { settings } = writer.state;
    const previous = settings[setting];
    const interrupted = previous?.pending;
    const lastApplied =
      interrupted?.action === "apply" && interrupted.target === before
        ? before
        : (previous?.verified ?? null);
    yield* writer.save({
      ...writer.state,
      settings: {
        ...settings,
        [setting]: {
          original: previous?.original ?? before,
          verified: lastApplied,
          pending: { action, before, target },
        },
      },
    });
    onStaged();
    yield* write;
    const verified = yield* observe(device, setting);
    if (verified.status !== "available" || verified.value !== target)
      return yield* new ChangeFailed({ reason: "unverified" });
  });

  const execute = Effect.fn("TvProfile.execute")(function* (execution: Execution) {
    const { device, writer, action, steps } = execution;
    const progress = new Map<Setting, ExecutionProgress["status"]>();
    const invalidateReview = Effect.gen(function* () {
      const { review } = writer.state;
      if (review?.valid)
        yield* writer.save({ ...writer.state, review: { ...review, valid: false } });
    });

    for (const { setting, before, target } of steps) {
      const result = yield* Effect.gen(function* () {
        const current = yield* observe(device, setting).pipe(
          Effect.tapError((failure) =>
            failure.reason === "conflict" ? invalidateReview : Effect.void,
          ),
        );
        if (current.status !== "available" || current.value !== before) {
          yield* invalidateReview;
          return yield* new ChangeFailed({ reason: "stale-precondition" });
        }
        const step = { writer, device, action, setting, before, target };
        if (before !== target) {
          yield* mutate(step, () => {
            progress.set(setting, "uncertain");
          });
        }
        yield* recordVerified(step);
        progress.set(setting, "verified");
      }).pipe(Effect.result);
      if (Result.isFailure(result)) {
        if (progress.size === 0 && result.failure.reason !== "stale-precondition")
          return yield* result.failure;
        return yield* new ExecutionFailed({
          failure: result.failure,
          progress: steps.map(({ setting }): ExecutionProgress => ({
            setting: settingPath(setting),
            status: progress.get(setting) ?? "untouched",
          })),
        });
      }
    }
  });

  return { observe, execute };
});

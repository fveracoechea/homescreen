import { Effect, Equal, Result, Schema } from "effect";
import { RecoveryJournal, type JournalWriter } from "../recovery-journal/main";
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
    const { writer, device, setting, before, target } = step;
    const change = { device, before, value: target };
    const write = writeFor(setting, change);
    if (!write) return yield* new ChangeFailed({ reason: "writes-disabled" });
    yield* writer.save(RecoveryJournal.changes.stage(writer.state, step));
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
        const state = writer.state;
        const verified = RecoveryJournal.changes.verify(state, step);
        if (verified !== state) yield* writer.save(verified);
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

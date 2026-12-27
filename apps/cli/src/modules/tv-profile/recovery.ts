import { Effect, Equal, Schema } from "effect";
import {
  JournalFailed,
  RecoveryJournal,
  type JournalState,
  type RecoverySettings,
  type ReviewedOperation,
} from "../recovery-journal/main";
import { SettingName, WebOs, type WebOsDevice } from "../web-os/main";
import { ChangeFailed } from "./errors";
import { makeExecution } from "./execution";
import { planReport, preferences, type Plan, type PlanReport, type Preference } from "./plan";
import { promotionalPreferences } from "./promotional-apps";
import type { Profile } from "./schemas";
import { settingPath, type SettingPath } from "./setting-path";
import { updateStatus, type DnsObservations } from "./update-status";

function matchesReview(proposed: ReadonlyArray<ReviewedOperation>, state: JournalState) {
  const { review, settings } = state;
  if (!review?.valid || review.settings.length !== proposed.length) return false;
  return proposed.every((operation, index) => {
    const reviewed = review.settings[index];
    if (Equal.equals(reviewed, operation)) return true;
    const { setting, observation, desired } = operation;
    const pending = settings[setting]?.pending;
    return (
      pending?.action === "apply" &&
      pending.target === desired &&
      observation.status === "available" &&
      observation.value === pending.target &&
      Equal.equals(reviewed, {
        ...operation,
        observation: { status: "available", value: pending.before },
      })
    );
  });
}

function mergeRecovery(local: RecoverySettings, imported: RecoverySettings) {
  for (const setting of RecoveryJournal.settingNames(imported)) {
    const previous = local[setting];
    const backup = imported[setting];
    if (previous && backup && previous.original !== backup.original)
      return Effect.fail(new JournalFailed({ reason: "backup-conflict" }));
  }
  return Effect.succeed({ ...imported, ...local });
}

interface RestoreInput {
  readonly dryRun: boolean;
  readonly from: string | undefined;
}

interface RestoreOperation {
  readonly setting: typeof SettingPath.Type;
  readonly current: boolean;
  readonly original: boolean;
  readonly status: "compliant" | "change-required" | "restored";
}

export interface RestoreReport {
  readonly status: "unmanaged" | RestoreOperation["status"];
  readonly operations: ReadonlyArray<RestoreOperation>;
}

export const makeRecovery = Effect.gen(function* () {
  const webOs = yield* WebOs;
  const journal = yield* RecoveryJournal;
  const { observe, execute } = yield* makeExecution;

  const observeProfile = Effect.fn("TvProfile.observeProfile")(function* (
    desired: ReadonlyArray<Preference>,
    verifiedDevice?: WebOsDevice,
  ) {
    const first = desired[0];
    if (!verifiedDevice && first && Schema.is(SettingName)(first.setting)) {
      const { device, observation } = yield* webOs.observeSetting(first.setting);
      const rest = yield* Effect.forEach(desired.slice(1), (preference) =>
        observe(device, preference.setting).pipe(
          Effect.map((observation) => ({ ...preference, observation })),
        ),
      );
      return { device, settings: [{ ...first, observation }, ...rest] };
    }
    const device = verifiedDevice ?? (yield* webOs.identify);
    const settings = yield* Effect.forEach(desired, (preference) =>
      observe(device, preference.setting).pipe(
        Effect.map((observation) => ({ ...preference, observation })),
      ),
    );
    return { device, settings };
  });

  const observeDesired = Effect.fn("TvProfile.observeDesired")(function* (
    profile: Profile,
    verifiedDevice?: WebOsDevice,
  ) {
    const promotions = yield* promotionalPreferences(webOs, profile);
    const observed = yield* observeProfile(
      preferences(profile),
      verifiedDevice ?? promotions?.device,
    );
    if (promotions && !Equal.equals(promotions.device, observed.device))
      return yield* new ChangeFailed({ reason: "conflict" });
    return {
      device: observed.device,
      settings: [...observed.settings, ...(promotions?.settings ?? [])],
    };
  });

  const plan = Effect.fn("TvProfile.plan")(function* (profile: Profile) {
    const observed = yield* observeDesired(profile);
    const state = yield* journal.read(observed.device);
    return { ...observed, report: planReport(observed.settings, state.settings) };
  });

  const status = Effect.fn("TvProfile.status")(function* (
    profile: Profile | undefined,
    dns: DnsObservations,
  ) {
    const device = yield* webOs.identify;
    const state = yield* journal.read(device);
    const { settings } = profile
      ? yield* observeDesired(profile, device)
      : yield* observeProfile(state.review?.settings ?? [], device);
    const report = planReport(settings, state.settings);
    const operations = report.operations.map((operation) => ({
      ...operation,
      blocked: operation.blocked || (operation.required && operation.current !== operation.desired),
    }));
    const observedAutoUpdate = settings.find(({ setting }) => setting === "autoUpdate");
    const autoUpdate =
      observedAutoUpdate?.observation ??
      (yield* observe(device, "autoUpdate").pipe(
        Effect.catchTag("WebOs.InspectionFailed", () => Effect.succeed(null)),
      ));
    const protection = yield* webOs.observeUpdateProtection(device);
    return {
      ...report,
      operations,
      blocked: operations.some(({ blocked }) => blocked),
      ...updateStatus({
        ...protection,
        ...dns,
        autoUpdate: autoUpdate?.status === "available" ? autoUpdate.value : null,
      }),
    } satisfies PlanReport;
  });

  const review = Effect.fn("TvProfile.review")(function* (reviewed: Plan) {
    const open = yield* journal.writer;
    const writer = yield* open(reviewed.device);
    yield* writer.save({ ...writer.state, review: { valid: true, settings: reviewed.settings } });
  }, Effect.scoped);

  const apply = Effect.fn("TvProfile.apply")(function* (profile: Profile) {
    const open = yield* journal.writer;
    const { device, settings } = yield* observeDesired(profile);
    const writer = yield* open(device);
    const report = planReport(settings, writer.state.settings);
    if (report.operations.some(({ status }) => status === "conflict"))
      return yield* new ChangeFailed({ reason: "conflict" });
    if (report.blocked) return yield* new ChangeFailed({ reason: "required-setting" });
    const selected = new Map(
      settings.map((operation) => [operation.setting, operation.observation]),
    );
    const reconciled = { ...writer.state.settings };
    for (const setting of RecoveryJournal.settingNames(reconciled)) {
      const entry = reconciled[setting];
      if (!entry?.pending) continue;
      const included = selected.get(setting);
      const observation = included ?? (yield* observe(device, setting));
      if (observation.status !== "available")
        return yield* new ChangeFailed({ reason: "unsafe-observation" });
      if (!included) {
        const { action, target } = entry.pending;
        reconciled[setting] = {
          ...entry,
          verified: action === "apply" && observation.value === target ? target : entry.verified,
          pending: null,
        };
      }
    }
    if (!matchesReview(settings, writer.state))
      return yield* new ChangeFailed({ reason: "review-required" });
    if (!Equal.equals(reconciled, writer.state.settings))
      yield* writer.save({ ...writer.state, settings: reconciled });
    const steps = settings.flatMap(({ setting, observation, desired }) =>
      observation.status === "available"
        ? [{ setting, before: observation.value, target: desired }]
        : [],
    );
    yield* execute({ writer, device, steps, action: "apply" });
    const applied = settings.map((operation): ReviewedOperation =>
      operation.observation.status === "available"
        ? { ...operation, observation: { status: "available", value: operation.desired } }
        : operation,
    );
    return planReport(applied, writer.state.settings);
  }, Effect.scoped);

  const restore = Effect.fn("TvProfile.restore")(function* (input: RestoreInput) {
    const { dryRun, from } = input;
    const open = dryRun ? null : yield* journal.writer;
    const device = yield* webOs.identify;
    const writer = open ? yield* open(device) : null;
    const local = writer?.state ?? (yield* journal.read(device));
    const settings =
      from === undefined
        ? local.settings
        : yield* journal
            .readBackup(from, device)
            .pipe(Effect.flatMap((imported) => mergeRecovery(local.settings, imported)));
    const steps = yield* Effect.forEach(RecoveryJournal.settingNames(settings), (setting) =>
      Effect.gen(function* () {
        const entry = settings[setting];
        if (!entry) return [];
        const observation = yield* observe(device, setting);
        if (observation.status !== "available")
          return yield* new ChangeFailed({ reason: "unsafe-observation" });
        return [{ setting, before: observation.value, target: entry.original }];
      }),
    ).pipe(Effect.map((groups) => groups.flat()));
    if (writer && steps.length > 0) {
      const { review } = local;
      yield* writer.save({ settings, review: review ? { ...review, valid: false } : null });
      yield* execute({ writer, device, steps, action: "restore" });
    }
    const operations = steps.map(({ setting, before, target }): RestoreOperation => ({
      setting: settingPath(setting),
      current: before,
      original: target,
      status: before === target ? "compliant" : dryRun ? "change-required" : "restored",
    }));
    const change = operations.find(({ status }) => status !== "compliant");
    return {
      status: change?.status ?? (operations.length ? "compliant" : "unmanaged"),
      operations,
    } satisfies RestoreReport;
  }, Effect.scoped);

  const exportRecovery = Effect.fn("TvProfile.exportRecovery")(function* (path: string) {
    const device = yield* webOs.identify;
    yield* journal.exportBackup(path, device);
  });

  return { plan, status, review, apply, restore, exportRecovery };
});

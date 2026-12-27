import { Effect, Equal, Schema, type Redacted } from "effect";
import {
  JournalFailed,
  RecoveryJournal,
  type JournalState,
  type JournalWriter,
  type RecoverySettings,
  type ReviewedOperation,
} from "../recovery-journal/main";
import { SettingName, WebOs, type WebOsDevice } from "../web-os/main";
import { ChangeFailed } from "./errors";
import { makeExecution } from "./execution";
import { planReport, preferences, type PlanReport, type Preference } from "./plan";
import { promotionalObservations, promotionalPreferences } from "./promotional-apps";
import {
  compareReboot,
  enforcementReport,
  requestedEnforcement,
  verifiedBaseline,
  type RebootReport,
} from "./reboot";
import type { Profile } from "./schemas";
import { settingPath, type SettingPath } from "./setting-path";
import { updateStatus, type DnsObservations } from "./update-status";

function matchesReview(
  proposed: ReadonlyArray<ReviewedOperation>,
  state: JournalState,
  deferred: boolean,
) {
  const { review, settings } = state;
  if (
    !review?.valid ||
    review.settings.length !== proposed.length ||
    (review.deferred ?? false) !== deferred
  )
    return false;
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

interface StatusInput extends DnsObservations {
  readonly profile: Profile | undefined;
  readonly recordRebootBaseline: boolean;
}

interface ReadUpdateStatusInput extends DnsObservations {
  readonly device: WebOsDevice;
  readonly settings: ReadonlyArray<ReviewedOperation>;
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
  readonly managedEnforcement: "none";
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

  const observeReviewed = Effect.fn("TvProfile.observeReviewed")(function* (
    desired: readonly Preference[],
    device: WebOsDevice,
  ) {
    const names = desired.map(({ setting }) => setting);
    const isSetting = Schema.is(SettingName);
    const regular = names.filter(isSetting);
    const settingsByName =
      regular.length && Object.hasOwn(webOs, "observeSettings")
        ? yield* webOs.observeSettings?.(device, regular) ?? Effect.undefined
        : undefined;
    const observeMembership =
      regular.length === names.length ? undefined : yield* promotionalObservations(webOs, device);
    const settings = yield* Effect.forEach(desired, (preference) => {
      const { setting } = preference;
      const observation = isSetting(setting)
        ? settingsByName?.get(setting)
        : observeMembership?.(setting);
      return (observation ? Effect.succeed(observation) : observe(device, setting)).pipe(
        Effect.map((current) => ({ ...preference, observation: current })),
      );
    });
    return { device, settings };
  });

  const observeDesired = Effect.fn("TvProfile.observeDesired")(function* (
    profile: Profile,
    verifiedDevice?: WebOsDevice,
  ) {
    const promotions = yield* promotionalPreferences(webOs, profile);
    const desired = preferences(profile);
    const observed = verifiedDevice
      ? yield* observeReviewed(desired, verifiedDevice)
      : yield* observeProfile(desired, promotions?.device);
    if (promotions && !Equal.equals(promotions.device, observed.device))
      return yield* new ChangeFailed({ reason: "conflict" });
    return {
      device: observed.device,
      settings: [...observed.settings, ...(promotions?.settings ?? [])],
    };
  });

  const stableBoot = Effect.fn("TvProfile.stableBoot")(function* (
    device: WebOsDevice,
    before: Redacted.Redacted<string> | null,
  ) {
    return before && Equal.equals(before, yield* webOs.observeBoot(device)) ? before : null;
  });

  const readReboot = Effect.fn("TvProfile.readReboot")(function* (
    device: WebOsDevice,
    baseline: JournalState["rebootBaseline"],
    before: Redacted.Redacted<string> | null,
    operations: PlanReport["operations"],
  ) {
    const boot = yield* stableBoot(device, before);
    const current = baseline && (yield* journal.read(device)).rebootBaseline;
    return compareReboot(Equal.equals(baseline, current) ? baseline : undefined, boot, operations);
  });

  const plan = Effect.fn("TvProfile.plan")(function* (profile: Profile) {
    const device = yield* webOs.identify;
    const state = yield* journal.read(device);
    const before = state.rebootBaseline ? yield* webOs.observeBoot(device) : null;
    const { settings } = yield* observeDesired(profile, device);
    const open = yield* journal.writer;
    const writer = yield* open(device);
    const report = planReport(settings, writer.state.settings);
    const reboot = yield* readReboot(device, state.rebootBaseline, before, report.operations);
    const requested = requestedEnforcement(profile);
    yield* writer.save({
      ...writer.state,
      review: { valid: true, settings, ...(requested === "deferred" ? { deferred: true } : {}) },
    });
    return {
      ...report,
      reboot,
      enforcement: enforcementReport(requested, reboot),
    } satisfies PlanReport;
  }, Effect.scoped);

  const readUpdateStatus = Effect.fn("TvProfile.readUpdateStatus")(function* (
    input: ReadUpdateStatusInput,
  ) {
    const { device, settings, dns, externalDns } = input;
    const observedAutoUpdate = settings.find(({ setting }) => setting === "autoUpdate");
    const [autoUpdate, protection] = yield* Effect.all(
      [
        observedAutoUpdate
          ? Effect.succeed(observedAutoUpdate.observation)
          : observe(device, "autoUpdate").pipe(
              Effect.catchTag("WebOs.InspectionFailed", () => Effect.succeed(null)),
            ),
        webOs.observeUpdateProtection(device),
      ],
      { concurrency: 2 },
    );
    return updateStatus({
      ...protection,
      dns,
      externalDns,
      autoUpdate: autoUpdate?.status === "available" ? autoUpdate.value : null,
    });
  });

  const recordReboot = Effect.fn("TvProfile.recordReboot")(function* (
    device: WebOsDevice,
    writer: JournalWriter,
    before: Redacted.Redacted<string> | null,
    operations: PlanReport["operations"],
  ): Effect.fn.Return<RebootReport, ChangeFailed | JournalFailed> {
    const boot = yield* stableBoot(device, before);
    if (!boot) return yield* new ChangeFailed({ reason: "reboot-unverified" });
    const baseline = verifiedBaseline(boot, writer.state, operations);
    if (!baseline) return yield* new ChangeFailed({ reason: "no-verified-settings" });
    yield* writer.save({ ...writer.state, rebootBaseline: baseline });
    return { status: "baseline-recorded", observations: [] };
  });

  const status = Effect.fn("TvProfile.status")(function* (input: StatusInput) {
    const { profile, recordRebootBaseline, dns, externalDns } = input;
    const device = yield* webOs.identify;
    const writer = recordRebootBaseline ? yield* (yield* journal.writer)(device) : null;
    const state = writer?.state ?? (yield* journal.read(device));
    const beforeBoot = writer || state.rebootBaseline ? yield* webOs.observeBoot(device) : null;
    const { settings } = profile
      ? yield* observeDesired(profile, device)
      : yield* observeReviewed(state.review?.settings ?? [], device);
    const report = planReport(settings, state.settings);
    const operations = report.operations.map((operation) => ({
      ...operation,
      blocked: operation.blocked || (operation.required && operation.current !== operation.desired),
    }));
    const blocked = operations.some(({ blocked }) => blocked);
    const updates = yield* readUpdateStatus({ device, settings, dns, externalDns });
    const reboot =
      writer && !blocked
        ? yield* recordReboot(device, writer, beforeBoot, operations)
        : yield* readReboot(device, state.rebootBaseline, beforeBoot, operations);
    const requested = requestedEnforcement(profile, state.review?.deferred);
    return {
      ...report,
      operations,
      blocked,
      reboot,
      enforcement: enforcementReport(requested, reboot),
      ...updates,
    } satisfies PlanReport;
  }, Effect.scoped);

  const reconcilePending = Effect.fn("TvProfile.reconcilePending")(function* (
    device: WebOsDevice,
    history: RecoverySettings,
    settings: ReadonlyArray<ReviewedOperation>,
  ) {
    const selected = new Map(
      settings.map((operation) => [operation.setting, operation.observation]),
    );
    let reconciled = history;
    for (const setting of RecoveryJournal.settingNames(reconciled)) {
      const entry = reconciled[setting];
      if (!entry?.pending) continue;
      const included = selected.get(setting);
      const observation = included ?? (yield* observe(device, setting));
      if (observation.status !== "available")
        return yield* new ChangeFailed({ reason: "unsafe-observation" });
      if (!included)
        reconciled = RecoveryJournal.changes.reconcile(reconciled, setting, observation.value);
    }
    return reconciled;
  });

  const apply = Effect.fn("TvProfile.apply")(function* (profile: Profile) {
    const open = yield* journal.writer;
    const { device, settings } = yield* observeDesired(profile);
    const writer = yield* open(device);
    const report = planReport(settings, writer.state.settings);
    if (report.operations.some(({ status }) => status === "conflict"))
      return yield* new ChangeFailed({ reason: "conflict" });
    if (report.blocked) return yield* new ChangeFailed({ reason: "required-setting" });
    const reconciled = yield* reconcilePending(device, writer.state.settings, settings);
    const requested = requestedEnforcement(profile);
    if (!matchesReview(settings, writer.state, requested === "deferred"))
      return yield* new ChangeFailed({ reason: "review-required" });
    if (writer.state.rebootBaseline || !Equal.equals(reconciled, writer.state.settings))
      yield* writer.save({ review: writer.state.review, settings: reconciled });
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
    const verified = planReport(applied, writer.state.settings);
    const reboot: RebootReport = { status: "no-baseline", observations: [] };
    return { ...verified, reboot, enforcement: enforcementReport(requested, reboot) };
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
      yield* writer.save({
        settings,
        review: review ? { ...review, valid: false } : null,
      });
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
      managedEnforcement: "none",
    } satisfies RestoreReport;
  }, Effect.scoped);

  const exportRecovery = Effect.fn("TvProfile.exportRecovery")(function* (path: string) {
    const device = yield* webOs.identify;
    yield* journal.exportBackup(path, device);
  });

  return { plan, status, apply, restore, exportRecovery };
});

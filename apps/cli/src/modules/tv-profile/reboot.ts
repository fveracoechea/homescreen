import { Equal, Redacted } from "effect";
import { RecoveryJournal, type JournalState, type RebootBaseline } from "../recovery-journal/main";
import type { PlanOperation } from "./plan";
import type { Profile } from "./schemas";
import { settingPath } from "./setting-path";

interface RebootObservation {
  readonly setting: PlanOperation["setting"];
  readonly before: boolean;
  readonly current: boolean | null;
  readonly status: "drift" | "unchanged" | "unverified";
}

export interface RebootReport {
  readonly status:
    | "no-baseline"
    | "baseline-recorded"
    | "boot-unverified"
    | "same-boot"
    | "different-boot";
  readonly observations: ReadonlyArray<RebootObservation>;
}

export function requestedEnforcement(profile: Profile | undefined, reviewedDeferred = false) {
  if (profile) return profile.enforcement?.afterBoot ?? "manual";
  return reviewedDeferred ? "deferred" : "manual";
}

export function enforcementReport(requested: "manual" | "deferred", reboot: RebootReport) {
  const observedDrift = reboot.observations.some(({ status }) => status === "drift");
  return {
    requested,
    effective: "manual",
    reason:
      requested === "manual"
        ? "manual-requested"
        : observedDrift
          ? "startup-unverified"
          : "no-observed-reset",
    scheduled: [],
    removal: "none",
  } as const;
}

export type EnforcementReport = ReturnType<typeof enforcementReport>;

export function verifiedBaseline(
  boot: Redacted.Redacted<string>,
  state: JournalState,
  operations: ReadonlyArray<PlanOperation>,
): RebootBaseline | null {
  const current = new Map(operations.map((operation) => [operation.setting, operation]));
  const settings = RecoveryJournal.settingNames(state.settings).flatMap((setting) => {
    const entry = state.settings[setting];
    const operation = current.get(settingPath(setting));
    if (entry?.pending !== null || entry.verified === null || operation?.operation !== "none")
      return [];
    if (operation.current !== entry.verified) return [];
    return [{ setting, value: entry.verified }];
  });
  const [first, ...rest] = settings;
  return first ? { boot: Redacted.value(boot), settings: [first, ...rest] } : null;
}

export function compareReboot(
  baseline: JournalState["rebootBaseline"],
  boot: Redacted.Redacted<string> | null,
  operations: ReadonlyArray<PlanOperation>,
): RebootReport {
  if (!baseline) return { status: "no-baseline", observations: [] };
  if (!boot) return { status: "boot-unverified", observations: [] };
  if (Equal.equals(boot, Redacted.make(baseline.boot)))
    return { status: "same-boot", observations: [] };
  const recorded = new Map(
    baseline.settings.map(({ setting, value }) => [settingPath(setting), value]),
  );
  return {
    status: "different-boot",
    observations: operations.flatMap((operation): RebootObservation[] => {
      const before = recorded.get(operation.setting);
      if (before === undefined) return [];
      const current = operation.operation === "skip" ? null : operation.current;
      return [
        {
          setting: operation.setting,
          before,
          current,
          status: current === null ? "unverified" : current === before ? "unchanged" : "drift",
        },
      ];
    }),
  };
}

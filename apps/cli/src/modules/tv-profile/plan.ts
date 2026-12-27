import { Option, Schema } from "effect";
import type { RecoverySettings, ReviewedOperation } from "../recovery-journal/main";
import { PrivacySettingName, PromotionalMembership, WebOs, type WebOsDevice } from "../web-os/main";
import { privacyPreferences } from "./privacy";
import type { EnforcementReport, RebootReport } from "./reboot";
import type { Profile } from "./schemas";
import { settingPath, type SettingPath } from "./setting-path";

export type Setting = ReviewedOperation["setting"];

function regionOf(setting: string) {
  const membership = Schema.decodeUnknownOption(PromotionalMembership)(setting);
  if (Option.isNone(membership)) return undefined;
  const [, , , , , region] = membership.value;
  return region === "-" ? undefined : region;
}

export type Preference = Pick<ReviewedOperation, "setting" | "desired" | "required">;

type UnavailableObservation = Exclude<ReviewedOperation["observation"], { status: "available" }>;

export interface PlanOperation {
  readonly setting: typeof SettingPath.Type;
  readonly nativeSetting?: ReturnType<typeof WebOs.nativePrivacySetting>;
  readonly current: boolean | null;
  readonly desired: boolean;
  readonly required: boolean;
  readonly status:
    | "compliant"
    | "change-required"
    | "drift"
    | "unsupported"
    | "unknown"
    | "conflict";
  readonly operation: "none" | "set" | "skip";
  readonly reason:
    | "already-matches"
    | "value-differs"
    | "drifted"
    | Exclude<ReviewedOperation["observation"], { status: "available" }>["reason"];
  readonly blocked: boolean;
}

interface SettingsReport {
  readonly profileVersion: Profile["version"];
  readonly blocked: boolean;
  readonly operations: ReadonlyArray<PlanOperation>;
}

export interface PlanReport extends SettingsReport {
  readonly reboot: RebootReport;
  readonly enforcement: EnforcementReport;
}

export interface Plan {
  readonly device: WebOsDevice;
  readonly settings: ReadonlyArray<ReviewedOperation>;
  readonly report: PlanReport;
}

export function preferences(profile: Profile): Preference[] {
  const managed = profile.privacy ? privacyPreferences(profile.privacy) : [];
  for (const { target, setting, scope } of WebOs.preloadSettings) {
    const preference = profile.preloading?.[target];
    if (preference === undefined) continue;
    managed.push({
      setting,
      desired: false,
      required: typeof preference !== "boolean" && preference.required && scope === "runtime",
    });
  }
  const firmware = profile.updates?.firmware;
  if (firmware !== undefined) {
    managed.push(
      { setting: "autoUpdate", desired: firmware, required: false },
      { setting: "homebrewBlockUpdates", desired: !firmware, required: false },
    );
  }
  return managed;
}

function skip(operation: ReviewedOperation, observation: UnavailableObservation): PlanOperation {
  return {
    setting: settingPath(operation.setting),
    current: "current" in observation ? (observation.current ?? null) : null,
    desired: operation.desired,
    required: operation.required,
    status: observation.status,
    operation: "skip",
    reason: observation.reason,
    blocked: operation.required || observation.status === "conflict",
  };
}

function describe(operation: ReviewedOperation, history: RecoverySettings): PlanOperation {
  const { setting, desired, required, observation } = operation;
  if (observation.status !== "available") return skip(operation, observation);
  const current = observation.value;
  const compliant = current === desired;
  const entry = history[setting];
  const pending = entry?.pending;
  const verified =
    pending?.action === "apply" && pending.target === current
      ? current
      : (entry?.verified ?? current);
  const drift = current !== verified;
  return {
    setting: settingPath(setting),
    current,
    desired,
    required,
    status: drift ? "drift" : compliant ? "compliant" : "change-required",
    operation: compliant ? "none" : "set",
    reason: drift ? "drifted" : compliant ? "already-matches" : "value-differs",
    blocked: false,
  };
}

export function planReport(
  settings: ReadonlyArray<ReviewedOperation>,
  history: RecoverySettings,
): SettingsReport {
  const managedRegions = new Set(Object.keys(history).map(regionOf));
  managedRegions.delete(undefined);
  const operations = settings.map((operation) => {
    if (Schema.is(PrivacySettingName)(operation.setting)) {
      return {
        ...describe(operation, history),
        nativeSetting: WebOs.nativePrivacySetting(operation.setting),
      };
    }
    const region = regionOf(operation.setting);
    const changed = region && managedRegions.size > 0 && !managedRegions.has(region);
    return describe(
      changed
        ? { ...operation, observation: { status: "conflict", reason: "regional-list-changed" } }
        : operation,
      history,
    );
  });
  return { profileVersion: 1, blocked: operations.some(({ blocked }) => blocked), operations };
}

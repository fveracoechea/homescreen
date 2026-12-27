import type { RecoverySettings, ReviewedOperation } from "../recovery-journal/main";
import { WebOs, type SettingName, type WebOsDevice } from "../web-os/main";
import { privacyPreferences } from "./privacy";
import type { Profile } from "./schemas";

export type Setting = typeof SettingName.Type;

export type Preference = Pick<ReviewedOperation, "setting" | "desired" | "required">;

export interface PlanOperation {
  readonly setting: `privacy.${Setting}`;
  readonly nativeSetting: ReturnType<typeof WebOs.nativePrivacySetting>;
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

export interface PlanReport {
  readonly profileVersion: Profile["version"];
  readonly blocked: boolean;
  readonly operations: ReadonlyArray<PlanOperation>;
}

export interface Plan {
  readonly device: WebOsDevice;
  readonly settings: ReadonlyArray<ReviewedOperation>;
  readonly report: PlanReport;
}

export function preferences(profile: Profile): Preference[] {
  return profile.privacy ? privacyPreferences(profile.privacy) : [];
}

function describe(operation: ReviewedOperation, history: RecoverySettings): PlanOperation {
  const { setting, desired, required, observation } = operation;
  const name = `privacy.${setting}` as const;
  const nativeSetting = WebOs.nativePrivacySetting(setting);
  if (observation.status !== "available") {
    return {
      setting: name,
      nativeSetting,
      current: null,
      desired,
      required,
      status: observation.status,
      operation: "skip",
      reason: observation.reason,
      blocked: required || observation.status === "conflict",
    };
  }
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
    setting: name,
    nativeSetting,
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
): PlanReport {
  const operations = settings.map((operation) => describe(operation, history));
  return { profileVersion: 1, blocked: operations.some(({ blocked }) => blocked), operations };
}

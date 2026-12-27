import type { HomePromotionObservation, WebOsDevice } from "../web-os/main";
import type { Profile } from "./schemas";

type PromotionPreference = NonNullable<NonNullable<Profile["privacy"]>["promotions"]>;

interface PlanOperation {
  readonly setting: "privacy.promotions";
  readonly current: boolean | null;
  readonly desired: boolean;
  readonly required: boolean;
  readonly status: "compliant" | "change-required" | "unsupported" | "unknown";
  readonly operation: "none" | "set" | "skip";
  readonly reason:
    | "already-matches"
    | "value-differs"
    | Exclude<HomePromotionObservation, { status: "available" }>["reason"];
  readonly blocked: boolean;
}

export interface PlanReport {
  readonly profileVersion: Profile["version"];
  readonly blocked: boolean;
  readonly operations: ReadonlyArray<PlanOperation>;
}

export interface Plan {
  readonly profile: Profile;
  readonly device: WebOsDevice;
  readonly observation: HomePromotionObservation | null;
  readonly report: PlanReport;
}

function planPromotions(
  preference: PromotionPreference,
  observation: HomePromotionObservation,
): PlanOperation {
  const desired = typeof preference === "boolean" ? preference : preference.value;
  const required = typeof preference !== "boolean" && preference.required;
  if (observation.status !== "available") {
    return {
      setting: "privacy.promotions",
      current: null,
      desired,
      required,
      status: observation.status,
      operation: "skip",
      reason: observation.reason,
      blocked: required,
    };
  }
  const current = observation.value;
  const compliant = current === desired;
  return {
    setting: "privacy.promotions",
    current,
    desired,
    required,
    status: compliant ? "compliant" : "change-required",
    operation: compliant ? "none" : "set",
    reason: compliant ? "already-matches" : "value-differs",
    blocked: false,
  };
}

interface PlanInput {
  readonly profile: Profile;
  readonly device: WebOsDevice;
  readonly observation: HomePromotionObservation | null;
}

export function planProfile(input: PlanInput): Plan {
  const { profile, device, observation } = input;
  const preference = profile.privacy?.promotions;
  const operation =
    preference === undefined || observation === null
      ? null
      : planPromotions(preference, observation);
  return {
    profile,
    device,
    observation,
    report: {
      profileVersion: profile.version,
      blocked: operation?.blocked ?? false,
      operations: operation === null ? [] : [operation],
    },
  };
}

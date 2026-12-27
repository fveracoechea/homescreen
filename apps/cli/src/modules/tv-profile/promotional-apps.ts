import { Effect, Equal } from "effect";
import {
  InspectionFailed,
  type PromotionalSetting,
  type WebOsDevice,
  type WebOsShape,
} from "../web-os/main";
import { ChangeFailed } from "./errors";
import type { Profile } from "./schemas";

export function observePromotionalApps(webOs: WebOsShape) {
  return (
    webOs.observePromotionalApps ??
    Effect.fail(new InspectionFailed({ reason: "invalid-response" }))
  );
}

export function promotionalPreferences(webOs: WebOsShape, profile: Profile) {
  const preference = profile.applications?.hidePromotionalApps;
  if (preference === undefined) return Effect.succeed(null);
  const desired = typeof preference === "boolean" ? preference : preference.value;
  const required = typeof preference !== "boolean" && preference.required;
  return observePromotionalApps(webOs).pipe(
    Effect.map(({ device, observations }) => ({
      device,
      settings: observations.map((entry) => ({ ...entry, desired, required })),
    })),
  );
}

export const observePromotionalMembership = Effect.fn("TvProfile.observePromotionalMembership")(
  function* (webOs: WebOsShape, device: WebOsDevice, setting: PromotionalSetting) {
    const { device: observed, observations } = yield* observePromotionalApps(webOs);
    if (!Equal.equals(observed, device)) return yield* new ChangeFailed({ reason: "conflict" });
    return (
      observations.find((entry) => entry.setting === setting)?.observation ??
      observations.find(({ observation }) => observation.status === "conflict")?.observation ??
      ({ status: "unknown", reason: "invalid-response" } as const)
    );
  },
);

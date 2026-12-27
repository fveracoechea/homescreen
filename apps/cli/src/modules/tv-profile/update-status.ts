import type { UpdateProtectionObservation } from "../web-os/main";
import type { DnsEvidence } from "./schemas";

export interface DnsObservations {
  readonly dns: typeof DnsEvidence.Type | "unverified";
  readonly externalDns: typeof DnsEvidence.Type | "unverified";
}

interface UpdateStatusInput extends DnsObservations, UpdateProtectionObservation {
  readonly autoUpdate: boolean | null;
}

const limitations = [
  "Update protections can affect security updates. They do not guarantee prevention or reverse installed firmware.",
  "DNS evidence is operator-supplied for sampled update hosts. A homelab resolver result does not verify the TV's resolver path.",
];

function toggle(value: boolean | null) {
  if (value === null) return "unknown";
  return value ? "enabled" : "disabled";
}

function homebrewState(
  input: UpdateStatusInput,
): "unknown" | "disabled" | "observedBlocked" | "pendingReboot" | "configuredUnverified" {
  const { homebrewFlag, localHosts, changedThisBoot } = input;
  if (homebrewFlag === null) return "unknown";
  if (!homebrewFlag) return "disabled";
  if (localHosts === "blocked") return "observedBlocked";
  if (localHosts === "notObserved" && changedThisBoot) return "pendingReboot";
  return "configuredUnverified";
}

export function updateStatus(input: UpdateStatusInput) {
  return {
    autoUpdate: toggle(input.autoUpdate),
    homebrew: homebrewState(input),
    homebrewFlag: input.homebrewFlag,
    localHosts: input.localHosts,
    softwareUpdateEnable: toggle(input.softwareUpdateEnable),
    dns: input.dns,
    externalDns: input.externalDns,
    updateLimitations: limitations,
  };
}

export type UpdateStatus = ReturnType<typeof updateStatus>;

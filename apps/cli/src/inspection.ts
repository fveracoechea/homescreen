import { Console, Effect } from "effect";
import { CliError } from "effect/cli";
import type { Inspection } from "./modules/tv-profile/main";
import type { InspectionFailed } from "./modules/web-os/main";

const accessDiagnostics = {
  unreachable: "Cannot reach the TV over SSH. Check its power, network and OpenSSH host alias.",
  "host-verification":
    "SSH host verification failed. Verify the TV's host key independently and check known_hosts.",
  unauthorized: "SSH rejected the configured key. Check OpenSSH identity and agent configuration.",
  "insufficient-access": "SSH connected without root access. Configure authorized root access.",
  timeout: "SSH timed out. Check the TV and the network before trying again.",
  "invalid-response":
    "The SSH access check returned an invalid response. Check the TV's SSH setup.",
  "ssh-failed": "SSH could not complete the access check. Check the OpenSSH client and host setup.",
  "device-identity": "The TV's verified SSH host key could not be identified.",
} satisfies Record<InspectionFailed["reason"], string>;

const capabilityDiagnostics = {
  missing: "not installed or the service is unavailable",
  "not-ready": "setup incomplete",
  denied: "the read was denied",
  version: "version is below the requirement",
  "api-level": "API level is below the requirement",
  "invalid-response": "the read returned an invalid response",
  "read-failed": "the read did not complete",
  timeout: "the read timed out",
};

function format(report: Inspection): string {
  const { system, homebrewChannel, homeChooser } = report;
  return [
    "SSH: reachable; authorized root access",
    `webOS: ${system.status === "available" ? `${system.model} · firmware ${system.firmware} · webOS ${system.platform}` : capabilityDiagnostics[system.reason]}`,
    `Homebrew Channel: ${homebrewChannel.status === "available" ? homebrewChannel.version : capabilityDiagnostics[homebrewChannel.reason]}`,
    `Home Chooser: ${homeChooser.status === "available" ? `${homeChooser.version} · API level ${homeChooser.apiLevel} · root ready` : capabilityDiagnostics[homeChooser.reason]}`,
    "Default Home and Homescreen launcher permission: unknown from SSH",
  ].join("\n");
}

function check(report: Inspection) {
  const { system, homebrewChannel, homeChooser } = report;
  const missing = [
    system.status === "available" ? "" : "Verify that webOS system information is readable.",
    homebrewChannel.status === "available"
      ? ""
      : "Install or update Homebrew Channel (0.8.0 or newer on webOS 11+) and finish root setup.",
    homeChooser.status === "available"
      ? ""
      : "Install or update Home Chooser (API level 2 or newer) and open it once to finish setup.",
  ].filter(Boolean);
  if (missing.length === 0) return Effect.void;
  return Effect.fail(new CliError.UserError({ cause: missing.join(" ") }));
}

interface ReportFailureInput {
  readonly json: boolean;
  readonly reason: InspectionFailed["reason"];
}

const reportFailure = Effect.fn("inspection.reportFailure")(function* (input: ReportFailureInput) {
  const { json, reason } = input;
  if (json) yield* Console.log(JSON.stringify({ error: reason }));
  return yield* new CliError.UserError({ cause: accessDiagnostics[reason] });
});

export const inspection = { format, check, reportFailure };

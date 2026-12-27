import { DateTime } from "effect";
import type { PerformanceObservation } from "../web-os/main";
import type { Snapshot } from "./schemas";

function comparisonReasons(baseline: Snapshot, current: Snapshot) {
  const before = baseline.observation;
  const after = current.observation;
  const reasons: string[] = [];
  if (before.deviceIdentity === null || after.deviceIdentity === null)
    reasons.push("device-unverified");
  else if (before.deviceIdentity !== after.deviceIdentity) reasons.push("different-device");
  if (!before.system || !after.system) reasons.push("firmware-unknown");
  else {
    if (before.system.model !== after.system.model) reasons.push("different-model");
    if (
      before.system.firmware !== after.system.firmware ||
      before.system.platform !== after.system.platform
    ) {
      reasons.push("different-firmware");
    }
  }
  if (!baseline.workload || !current.workload) reasons.push("workload-unspecified");
  else if (baseline.workload !== current.workload) reasons.push("different-workload");
  return reasons;
}

function readings(observation: PerformanceObservation) {
  const { runningApps, preloadPolicies } = observation;
  return {
    availableMemory: observation.availableMemory,
    swapUsed: observation.swapUsed,
    swapTotal: observation.swapTotal,
    uptime: observation.uptime,
    varAvailable: observation.varAvailable,
    mediaAvailable: observation.mediaAvailable,
    osProcessCount: observation.osProcessCount,
    runningAppCount: runningApps?.length ?? null,
    preloadPolicyCount: preloadPolicies?.length ?? null,
    enabledPreloadPolicyCount: preloadPolicies?.filter((policy) => policy.enabled).length ?? null,
    allowedPreloadPolicyCount:
      preloadPolicies && preloadPolicies.every((policy) => policy.allowed !== null)
        ? preloadPolicies.filter((policy) => policy.allowed).length
        : null,
  };
}

type Readings = ReturnType<typeof readings>;
const metrics = [
  ["availableMemory", "MiB", "Available memory"],
  ["swapUsed", "MiB", "Swap used"],
  ["swapTotal", "MiB", "Swap total"],
  ["uptime", "seconds", "Uptime"],
  ["varAvailable", "MiB", "/var available"],
  ["mediaAvailable", "MiB", "/media available"],
  ["osProcessCount", "count", "OS processes"],
  ["runningAppCount", "count", "Running app-manager applications"],
  ["preloadPolicyCount", "count", "Preload policies"],
  ["enabledPreloadPolicyCount", "count", "Enabled preload policies"],
  ["allowedPreloadPolicyCount", "count", "Allowed preload policies"],
] as const satisfies ReadonlyArray<readonly [keyof Readings, string, string]>;

interface ReportInput {
  readonly current: Snapshot;
  readonly baseline: Snapshot | null;
  readonly saved: boolean;
}

function shareable(input: ReportInput) {
  const { current, baseline, saved } = input;
  const reasons = baseline ? comparisonReasons(baseline, current) : [];
  const now = readings(current.observation);
  const before = baseline ? readings(baseline.observation) : null;
  return {
    version: 1,
    capturedAt: DateTime.formatIso(current.capturedAt),
    system: current.observation.system,
    saved,
    comparison: baseline
      ? {
          status: reasons.length === 0 ? "comparable" : "incomparable",
          reasons,
          baselineCapturedAt: DateTime.formatIso(baseline.capturedAt),
          baselineSystem: baseline.observation.system,
        }
      : null,
    preloading: {
      current: current.observation.preloadSummary ?? null,
      baseline: baseline?.observation.preloadSummary ?? null,
      limits: [
        "Unsupported means Homescreen has no recognized control for that target.",
        "Runtime and persistent settings do not establish whether an app stopped.",
        "App Manager does not account for all OS processes or background services.",
        "A persistent entry does not establish behavior after reboot.",
      ],
    },
    metrics: metrics.map(([metric, unit]) => {
      const value = now[metric];
      if (!before) return { metric, unit, current: value };
      const previous = before[metric];
      return {
        metric,
        unit,
        baseline: previous,
        current: value,
        delta:
          reasons.length === 0 && value !== null && previous !== null ? value - previous : null,
      };
    }),
  };
}

function format(input: ReportInput) {
  const report = shareable(input);
  const { comparison, system } = report;
  const formatValue = (value: number | null, unit: string) =>
    value === null
      ? "unavailable"
      : `${Number(value.toFixed(2))}${unit === "count" ? "" : ` ${unit}`}`;
  const lines = report.metrics.map((metric, index) => {
    const { unit, current } = metric;
    const label = metrics[index]?.[2] ?? metric.metric;
    const suffix =
      "baseline" in metric
        ? ` (baseline: ${formatValue(metric.baseline ?? null, unit)}; delta: ${formatValue(metric.delta ?? null, unit)})`
        : "";
    return `${label}: ${formatValue(current, unit)}${suffix}`;
  });
  return [
    `Captured: ${report.capturedAt}`,
    system
      ? `${system.model} · firmware ${system.firmware} · webOS ${system.platform}`
      : "Firmware: unavailable",
    ...(comparison
      ? [
          `Comparison: ${comparison.status}${comparison.reasons.length ? ` (${comparison.reasons.join(", ")})` : ""}`,
        ]
      : []),
    ...lines,
    ...formatInventory("Current", input.current.observation),
    ...(input.baseline ? formatInventory("Baseline", input.baseline.observation) : []),
    ...(report.saved ? ["Snapshot saved."] : []),
    ...report.preloading.limits,
    "Resource use is not a measurement of startup or interaction latency.",
  ].join("\n");
}

function formatInventory(label: string, observation: PerformanceObservation) {
  const { runningApps, preloadPolicies } = observation;
  const policies = preloadPolicies
    ? [...preloadPolicies].sort((left, right) => left.appId.localeCompare(right.appId))
    : null;
  return [
    `${label} app-manager entries: ${runningApps?.join(", ") || (runningApps ? "none" : "unavailable")}`,
    `${label} preload policy details:`,
    ...(policies?.map(({ appId, enabled, allowed }) => {
      const permission =
        allowed === null ? "allowance unavailable" : allowed ? "allowed" : "not allowed";
      return `  ${appId}: ${enabled ? "enabled" : "disabled"}, ${permission}`;
    }) ?? ["  unavailable"]),
    ...(policies?.length === 0 ? ["  none"] : []),
    `${label} reviewed preload targets:`,
    ...(observation.preloadSummary?.map((entry) => {
      const flag = (value: boolean | null) =>
        value === null ? "unavailable" : value ? "yes" : "no";
      return `  ${entry.target}: ${entry.control}; runtime enabled: ${flag(entry.runtimeEnabled)}; persistent allowed: ${flag(entry.persistentAllowed)}; listed by App Manager: ${flag(entry.appManagerRunning)}`;
    }) ?? ["  unavailable"]),
  ];
}

export const performanceReport = { shareable, format };

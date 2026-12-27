import { Effect, Equal, Schema } from "effect";
import type { SshProbe, SshShape } from "../ssh/main";
import { InspectionFailed } from "./errors";
import type { WebOsDevice } from "./main";
import { preloadInspection, summarizePreloads } from "./preload";
import { AppId, SystemReply, type PerformanceObservation } from "./schemas";

const UInt = Schema.FiniteFromString.check(Schema.isInt(), Schema.isGreaterThanOrEqualTo(0));
const Seconds = Schema.FiniteFromString.check(Schema.isGreaterThanOrEqualTo(0));
const ProcessIds = Schema.Array(UInt.check(Schema.isGreaterThan(0)));
const UptimeRow = /^(\d+(?:\.\d+)?)\s+\d+(?:\.\d+)?$/;
const DfRow = /^\S+\s+\d+\s+\d+\s+(?<quantity>\d+)\s+\d+%\s+(?<key>\/\w+)$/;
const MemoryRow = /^(?<key>\w+):\s+(?<quantity>\d+)\s+kB$/;

const RunningReply = Schema.fromJsonString(
  Schema.Struct({
    returnValue: Schema.Literal(true),
    running: Schema.Array(Schema.Struct({ id: AppId })),
  }),
);

function quantities(raw: string | null, pattern: RegExp) {
  const values = new Map<string, number | null>();
  for (const line of raw?.split("\n") ?? []) {
    const { key, quantity } = pattern.exec(line.trim())?.groups ?? {};
    if (!key || quantity === undefined) continue;
    const amount = Schema.decodeOption(UInt)(quantity);
    values.set(key, values.has(key) || amount._tag === "None" ? null : amount.value / 1024);
  }
  return (key: string) => values.get(key) ?? null;
}

export function observePerformance(ssh: SshShape, device: WebOsDevice | null) {
  const read = (probe: SshProbe) =>
    ssh.read(probe).pipe(
      Effect.flatMap(({ stdout, exitCode, hostKey }) =>
        device && !Equal.equals(device, hostKey)
          ? Effect.fail(new InspectionFailed({ reason: "device-identity" }))
          : Effect.succeed(exitCode === 0 ? stdout : null),
      ),
      Effect.catchTag("Ssh.SshReadFailed", () => Effect.succeed(null)),
    );
  return Effect.gen(function* () {
    const preload = preloadInspection(ssh, device);
    const [
      systemReply,
      memory,
      uptime,
      storage,
      processes,
      running,
      policies,
      inventory,
      configuration,
    ] = yield* Effect.all(
      [
        read("system").pipe(Effect.map(Schema.decodeUnknownOption(SystemReply))),
        read("memory"),
        read("uptime"),
        read("storage"),
        read("processes"),
        read("runningApps").pipe(Effect.map(Schema.decodeUnknownOption(RunningReply))),
        preload.policies,
        preload.inventory,
        preload.configuration,
      ],
      { concurrency: 2 },
    );
    const system =
      systemReply._tag === "Some" && systemReply.value.returnValue
        ? {
            model: systemReply.value.modelName,
            firmware: systemReply.value.firmwareVersion,
            platform: systemReply.value.sdkVersion,
          }
        : null;
    const memoryMiB = quantities(memory, MemoryRow);
    const storageMiB = quantities(storage, DfRow);
    const swapTotal = memoryMiB("SwapTotal");
    const swapFree = memoryMiB("SwapFree");
    const uptimeSeconds = Schema.decodeUnknownOption(Seconds)(
      UptimeRow.exec(uptime?.trim() ?? "")?.[1],
    );
    const pids = Schema.decodeUnknownOption(ProcessIds)(processes?.match(/\S+/g));
    const runningApps =
      running._tag === "Some"
        ? [...new Set(running.value.running.map(({ id }) => id))].sort()
        : null;
    return {
      system,
      availableMemory: memoryMiB("MemAvailable"),
      swapTotal,
      swapUsed:
        swapTotal !== null && swapFree !== null && swapFree <= swapTotal
          ? swapTotal - swapFree
          : null,
      uptime: uptimeSeconds._tag === "Some" ? uptimeSeconds.value : null,
      varAvailable: storageMiB("/var"),
      mediaAvailable: storageMiB("/media"),
      osProcessCount: pids._tag === "Some" ? new Set(pids.value).size : null,
      runningApps,
      preloadPolicies: policies.status === "available" ? policies.value : null,
      preloadSummary: summarizePreloads({ inventory, policies, configuration, runningApps }),
    } satisfies Omit<PerformanceObservation, "deviceIdentity">;
  });
}

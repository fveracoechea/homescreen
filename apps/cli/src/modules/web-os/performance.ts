import { createHash } from "node:crypto";
import { Effect, Schema } from "effect";
import type { SshProbe, SshShape } from "../ssh/main";
import { AppId, SystemReply, type PerformanceObservation } from "./schemas";

const MachineId = Schema.Trim.check(Schema.isPattern(/^(?!0{32}$)[0-9a-f]{32}$/));
const UInt = Schema.FiniteFromString.check(Schema.isInt(), Schema.isGreaterThanOrEqualTo(0));
const Seconds = Schema.FiniteFromString.check(Schema.isGreaterThanOrEqualTo(0));
const ProcessIds = Schema.Array(UInt);
const DfRow = /^\S+\s+\d+\s+\d+\s+(?<quantity>\d+)\s+\d+%\s+(?<key>\/\w+)$/;
const MemoryRow = /^(?<key>\w+):\s+(?<quantity>\d+)\s+kB$/;

const RunningReply = Schema.fromJsonString(
  Schema.Struct({
    returnValue: Schema.Literal(true),
    running: Schema.Array(Schema.Struct({ id: AppId })),
  }),
);
const PreloadReply = Schema.fromJsonString(
  Schema.Struct({
    returnValue: Schema.Literal(true),
    applications: Schema.Array(
      Schema.Struct({
        id: AppId,
        isEnabled: Schema.Boolean,
        isAllowed: Schema.optionalKey(Schema.Boolean),
      }),
    ),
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

export function observePerformance(ssh: SshShape) {
  const read = (probe: SshProbe) =>
    ssh.read(probe).pipe(
      Effect.map(({ stdout, exitCode }) => (exitCode === 0 ? stdout : null)),
      Effect.catchTag("Ssh.SshReadFailed", () => Effect.succeed(null)),
    );
  return Effect.gen(function* () {
    const [systemReply, machineId, memory, uptime, storage, processes, running, preload] =
      yield* Effect.all(
        [
          read("system").pipe(Effect.map(Schema.decodeUnknownOption(SystemReply))),
          read("machineId").pipe(Effect.map(Schema.decodeUnknownOption(MachineId))),
          read("memory"),
          read("uptime"),
          read("storage"),
          read("processes"),
          read("runningApps").pipe(Effect.map(Schema.decodeUnknownOption(RunningReply))),
          read("preloadPolicies").pipe(Effect.map(Schema.decodeUnknownOption(PreloadReply))),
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
    const deviceIdentity =
      machineId._tag === "Some"
        ? createHash("sha256")
            .update(`homescreen/performance/machine-id:${machineId.value}`)
            .digest("hex")
        : null;
    const memoryMiB = quantities(memory, MemoryRow);
    const storageMiB = quantities(storage, DfRow);
    const swapTotal = memoryMiB("SwapTotal");
    const swapFree = memoryMiB("SwapFree");
    const uptimeSeconds = Schema.decodeUnknownOption(Seconds)(uptime?.trim().split(/\s+/, 1)[0]);
    const pids = Schema.decodeUnknownOption(ProcessIds)(processes?.trim().split(/\s+/));
    return {
      system,
      deviceIdentity,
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
      runningApps:
        running._tag === "Some"
          ? [...new Set(running.value.running.map(({ id }) => id))].sort()
          : null,
      preloadPolicies:
        preload._tag === "Some"
          ? preload.value.applications.map(({ id, isEnabled, isAllowed }) => ({
              appId: id,
              enabled: isEnabled,
              allowed: isAllowed ?? null,
            }))
          : null,
    } satisfies PerformanceObservation;
  });
}

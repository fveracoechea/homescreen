import { expect, test } from "bun:test";
import { BunServices } from "@effect/platform-bun";
import { mkdtemp, rm, stat, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Effect, Layer, Ref } from "effect";
import { Command } from "effect/cli";
import { TestConsole } from "effect/testing";
import { createCommand } from "./command";
import { EffectTest } from "./lib/effect-test";
import { WebOs, type PerformanceObservation } from "./modules/web-os/main";

const initial: PerformanceObservation = {
  deviceIdentity: "a".repeat(64),
  system: { model: "OLED77C3PUA", firmware: "43.22.04", platform: "11.2.0" },
  availableMemory: 320,
  swapUsed: null,
  swapTotal: null,
  uptime: null,
  varAvailable: null,
  mediaAvailable: null,
  osProcessCount: null,
  runningApps: null,
  preloadPolicies: null,
};

const fixture = Effect.gen(function* () {
  const stateRoot = yield* Effect.acquireRelease(
    Effect.promise(() => mkdtemp(join(tmpdir(), "homescreen-performance-test-"))),
    (directory) => Effect.promise(() => rm(directory, { recursive: true, force: true })),
  );
  const device = yield* Ref.make(initial);
  const args = ["inspect", "performance", "--host", "private-host", "--state-root", stateRoot];
  const run = (...flags: ReadonlyArray<string>) =>
    Command.runWith(
      createCommand(() => Layer.mock(WebOs, { performance: Ref.get(device) })),
      { version: "0.0.0" },
    )([...args, ...flags]);
  return { device, run, stateRoot };
});

test("a fresh command compares the current observation to a saved snapshot", () =>
  EffectTest.run({
    layer: BunServices.layer,
    effect: Effect.gen(function* () {
      const { run, device, stateRoot } = yield* fixture;
      const args = ["--workload", "private-idle-procedure", "--json"];
      yield* run(...args, "--save", "baseline");
      yield* Ref.update(device, (value) => ({ ...value, availableMemory: 352 }));
      yield* run(...args, "--compare", "baseline");

      const file = yield* Effect.promise(() => stat(join(stateRoot, "snapshots", "baseline.json")));
      expect(file.mode & 0o777).toBe(0o600);
      const output = yield* TestConsole.logLines;
      expect(output).toHaveLength(2);
      const metrics: unknown = expect.arrayContaining([
        { metric: "availableMemory", unit: "MiB", baseline: 320, current: 352, delta: 32 },
        { metric: "swapUsed", unit: "MiB", baseline: null, current: null, delta: null },
      ]);
      expect(JSON.parse(String(output[1]))).toMatchObject({
        comparison: { status: "comparable" },
        metrics,
      });
      expect(output.join()).not.toMatch(/private-|a{64}/);
    }),
  }));

test("comparison flags changes in device, firmware and workload and suppresses deltas", () =>
  EffectTest.run({
    layer: BunServices.layer,
    effect: Effect.gen(function* () {
      const { run, device } = yield* fixture;
      yield* run("--workload", "idle-v1", "--save", "baseline");
      yield* Ref.set(device, {
        ...initial,
        deviceIdentity: "b".repeat(64),
        system: { model: "OLED77C3PUA", firmware: "43.22.05", platform: "11.2.0" },
        availableMemory: 352,
      });
      yield* run("--workload", "app-launch-v1", "--compare", "baseline", "--json");
      yield* run("--compare", "baseline", "--json");
      const output = yield* TestConsole.logLines;
      const metrics: unknown = expect.arrayContaining([
        { metric: "availableMemory", unit: "MiB", baseline: 320, current: 352, delta: null },
      ]);
      expect(JSON.parse(String(output[1]))).toMatchObject({
        comparison: {
          status: "incomparable",
          reasons: ["different-device", "different-firmware", "different-workload"],
        },
        metrics,
      });
      expect(output[2]).toContain("workload-unspecified");
    }),
  }));

test("named snapshots reject missing, invalid and reused baselines", () =>
  EffectTest.run({
    layer: BunServices.layer,
    effect: Effect.gen(function* () {
      const { run, stateRoot } = yield* fixture;
      const missing = yield* Effect.flip(run("--compare", "absent", "--json"));
      expect(missing.message).toContain("does not exist");
      const traversal = yield* Effect.flip(run("--save", "../outside", "--json"));
      expect(traversal._tag).toBe("ShowHelp");

      yield* run("--save", "baseline");
      const exists = yield* Effect.flip(run("--save", "baseline", "--json"));
      expect(exists.message).toContain("already has this name");

      const outside = join(stateRoot, "outside.json");
      yield* Effect.promise(() => writeFile(outside, '{"version":2}', { mode: 0o600 }));
      yield* Effect.promise(() => symlink(outside, join(stateRoot, "snapshots", "linked.json")));
      yield* Effect.flip(run("--compare", "linked", "--json"));
      yield* Effect.promise(() =>
        writeFile(join(stateRoot, "snapshots", "baseline.json"), '{"version":2}'),
      );
      yield* Effect.flip(run("--compare", "baseline", "--json"));

      const output = yield* TestConsole.logLines;
      expect(output).toContain('{"error":"missing-baseline"}');
      expect(output).toContain('{"error":"snapshot-exists"}');
      expect(output.slice(-2)).toEqual([
        '{"error":"invalid-snapshot"}',
        '{"error":"invalid-snapshot"}',
      ]);
    }),
  }));

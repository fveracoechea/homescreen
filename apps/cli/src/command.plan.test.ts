import { expect, test } from "bun:test";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { BunServices } from "@effect/platform-bun";
import { Effect, Layer, Redacted, Ref } from "effect";
import { Command } from "effect/cli";
import { TestConsole } from "effect/testing";
import { createCommand } from "./command";
import { EffectTest } from "./lib/effect-test";
import { WebOs, type SettingObservation } from "./modules/web-os/main";

const tempDirectory = Effect.acquireRelease(
  Effect.promise(() => mkdtemp(join(tmpdir(), "homescreen-plan-test-"))),
  (directory) => Effect.promise(() => rm(directory, { recursive: true, force: true })),
);

test("plan is deterministic for the same TV state and leaves promotions unchanged", () =>
  EffectTest.run({
    layer: BunServices.layer,
    effect: Effect.gen(function* () {
      const directory = yield* tempDirectory;
      const profile = join(directory, "living-room.json");
      yield* Effect.promise(() =>
        Bun.write(profile, '{"version":1,"privacy":{"homePromotion":false}}'),
      );
      const device = yield* Ref.make<typeof SettingObservation.Type>({
        status: "available",
        value: true,
      });
      const run = Command.runWith(
        createCommand(() =>
          Layer.mock(WebOs, {
            identify: Effect.succeed(Redacted.make("simulated-private-host-key")),
            observeSetting: () =>
              Ref.get(device).pipe(
                Effect.map((observation) => ({
                  device: Redacted.make("simulated-private-host-key"),
                  observation,
                })),
              ),
          }),
        ),
        { version: "0.0.0" },
      );
      const args = [
        "plan",
        "--host",
        "private-tv-alias",
        "--profile",
        profile,
        "--state-dir",
        directory,
      ];
      yield* run([...args, "--json"]);
      yield* run([...args, "--json"]);
      yield* run(args);
      yield* run(args);
      const output = yield* TestConsole.logLines;
      expect(output).toHaveLength(4);
      expect(output[0]).toBe(output[1]);
      expect(output[2]).toBe(output[3]);
      expect(JSON.parse(String(output[0]))).toEqual({
        profileVersion: 1,
        blocked: false,
        reboot: { status: "no-baseline", observations: [] },
        enforcement: {
          requested: "manual",
          effective: "manual",
          reason: "manual-requested",
          scheduled: [],
          removal: "none",
        },
        operations: [
          {
            setting: "privacy.promotions",
            nativeSetting: { category: "general", key: "homePromotion" },
            current: true,
            desired: false,
            required: false,
            status: "change-required",
            operation: "set",
            reason: "value-differs",
            blocked: false,
          },
        ],
      });
      expect(output[2]).toContain("Home Promotion: on → off [change required; set]");
      expect(output.join()).not.toContain("private");
      expect(yield* Ref.get(device)).toEqual({ status: "available", value: true });
    }),
  }));

test("plan skips optional unsupported settings and fails unmet requirements", () =>
  EffectTest.run({
    layer: BunServices.layer,
    effect: Effect.gen(function* () {
      const directory = yield* tempDirectory;
      const profile = join(directory, "living-room.json");
      const device = yield* Ref.make<typeof SettingObservation.Type>({
        status: "unsupported",
        reason: "not-supported",
      });
      const run = Command.runWith(
        createCommand(() =>
          Layer.mock(WebOs, {
            identify: Effect.succeed(Redacted.make("simulated-private-host-key")),
            observeSetting: () =>
              Ref.get(device).pipe(
                Effect.map((observation) => ({
                  device: Redacted.make("simulated-private-host-key"),
                  observation,
                })),
              ),
          }),
        ),
        { version: "0.0.0" },
      );
      const plan = run(["plan", "--profile", profile, "--state-dir", directory, "--json"]);
      yield* Effect.promise(() =>
        Bun.write(profile, '{"version":1,"privacy":{"homePromotion":false}}'),
      );
      yield* plan;
      yield* Effect.promise(() =>
        Bun.write(
          profile,
          '{"version":1,"privacy":{"homePromotion":{"value":false,"required":true}}}',
        ),
      );
      expect((yield* Effect.flip(plan)).message).toContain("required setting");
      yield* Ref.set(device, { status: "unknown", reason: "invalid-response" });
      expect((yield* Effect.flip(plan)).message).toContain("required setting");
      yield* Ref.set(device, { status: "available", value: false });
      yield* plan;
      const output = yield* TestConsole.logLines;
      expect(output.map((line): unknown => JSON.parse(String(line)))).toMatchObject([
        {
          blocked: false,
          operations: [{ status: "unsupported", operation: "skip", blocked: false }],
        },
        {
          blocked: true,
          operations: [{ status: "unsupported", operation: "skip", blocked: true }],
        },
        { blocked: true, operations: [{ status: "unknown", operation: "skip", blocked: true }] },
        {
          blocked: false,
          operations: [{ status: "compliant", operation: "none", blocked: false }],
        },
      ]);
    }),
  }));

test("profiles reject unknown keys and values without disclosing the input", () =>
  EffectTest.run({
    layer: BunServices.layer,
    effect: Effect.gen(function* () {
      const directory = yield* tempDirectory;
      const profile = join(directory, "living-room.json");
      const run = Command.runWith(
        createCommand(() => Layer.mock(WebOs, {})),
        {
          version: "0.0.0",
        },
      );
      const plan = run(["plan", "--profile", profile, "--json"]);
      for (const content of [
        '{"version":1,"host":"private-lan-address"}',
        '{"version":1,"privacy":{"other":"private-value"}}',
        '{"version":1,"privacy":{"promotions":"off"}}',
        '{"version":1,"privacy":{"promotions":{"value":false,"required":true,"token":"private-token"}}}',
        '{"version":2}',
        "{",
      ]) {
        yield* Effect.promise(() => Bun.write(profile, content));
        const failure = yield* Effect.flip(plan);
        expect(failure.message).toContain("Invalid TV Profile");
        expect(failure.message).not.toContain("private");
      }
      const output = yield* TestConsole.logLines;
      expect(output).toEqual(Array.from({ length: 6 }, () => '{"error":"invalid-profile"}'));
    }),
  }));

test("editor schema declares the same strict, versioned profile structure", () =>
  EffectTest.run({
    layer: BunServices.layer,
    effect: Effect.gen(function* () {
      const run = Command.runWith(
        createCommand(() => Layer.mock(WebOs, {})),
        {
          version: "0.0.0",
        },
      );
      yield* run(["profile-schema"]);
      const [output] = yield* TestConsole.logLines;
      expect(JSON.parse(String(output))).toMatchObject({
        $schema: "https://json-schema.org/draft/2020-12/schema",
        required: ["version"],
        additionalProperties: false,
        properties: {
          version: { enum: [1] },
          privacy: {
            additionalProperties: false,
            properties: {
              promotions: {
                anyOf: [
                  { type: "boolean" },
                  { required: ["value", "required"], additionalProperties: false },
                ],
              },
            },
          },
        },
      });
    }),
  }));

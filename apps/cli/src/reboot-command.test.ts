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
import { WebOs, type SettingName } from "./modules/web-os/main";

const firstBoot = "1a5cb040-9775-4e85-a955-53689ad26b51";
const nextBoot = "9aeb5be1-3ac2-4620-a2b9-c309f1f0c960";

const fixture = Effect.gen(function* () {
  const directory = yield* Effect.acquireRelease(
    Effect.promise(() => mkdtemp(join(tmpdir(), "homescreen-reboot-test-"))),
    (path) => Effect.promise(() => rm(path, { recursive: true, force: true })),
  );
  const profile = join(directory, "profile.json");
  yield* Effect.promise(() =>
    Bun.write(
      profile,
      JSON.stringify({ version: 1, privacy: { promotions: false, adCookie: false } }),
    ),
  );
  const device = Redacted.make("private-host-key");
  const boot = yield* Ref.make<string | null>(firstBoot);
  const settings = yield* Ref.make<Partial<Record<typeof SettingName.Type, boolean>>>({
    promotions: true,
    adCookie: true,
  });
  const writes = yield* Ref.make<Array<[typeof SettingName.Type, boolean]>>([]);
  const webOs = Layer.mock(WebOs, {
    identify: Effect.succeed(device),
    observeBoot: () =>
      Ref.get(boot).pipe(Effect.map((value) => (value === null ? null : Redacted.make(value)))),
    observeSetting: (setting) =>
      Effect.gen(function* () {
        const value = (yield* Ref.get(settings))[setting];
        return {
          device,
          observation:
            value === undefined
              ? { status: "unsupported" as const, reason: "not-supported" as const }
              : { status: "available" as const, value },
        };
      }),
    setSetting: (setting, { before, value }) =>
      Effect.gen(function* () {
        expect((yield* Ref.get(settings))[setting]).toBe(before);
        yield* Ref.update(settings, (current) => ({ ...current, [setting]: value }));
        yield* Ref.update(writes, (history) => history.concat([[setting, value]]));
      }),
    observeUpdateProtection: () =>
      Effect.succeed({
        softwareUpdateEnable: null,
        homebrewFlag: null,
        localHosts: "unknown",
        changedThisBoot: null,
      }),
  });
  const run = (command: "plan" | "apply" | "status" | "restore", ...flags: string[]) =>
    Command.runWith(
      createCommand(() => webOs),
      { version: "0.0.0" },
    )([
      command,
      "--state-dir",
      join(directory, "state"),
      "--json",
      ...(command === "plan" || command === "apply" ? ["--profile", profile] : []),
      ...flags,
    ]);
  return { run, boot, settings, writes, profile };
});

test("status compares verified values across an OS reboot without disclosing boot IDs", () =>
  EffectTest.run({
    layer: BunServices.layer,
    effect: Effect.gen(function* () {
      const { run, boot, settings, writes } = yield* fixture;
      yield* run("plan");
      yield* run("apply");
      yield* run("status", "--record-reboot-baseline");
      yield* Ref.update(settings, (current) => ({ ...current, promotions: true }));
      yield* run("status");
      yield* Ref.set(boot, nextBoot);
      yield* run("status");
      const output = yield* TestConsole.logLines;
      const [, , baseline, sameBoot, rebooted] = output.map((line): unknown =>
        JSON.parse(String(line)),
      );
      expect(baseline).toMatchObject({ reboot: { status: "baseline-recorded" } });
      expect(sameBoot).toMatchObject({ reboot: { status: "same-boot", observations: [] } });
      expect(String(output[3])).toContain('"status":"drift"');
      expect(rebooted).toMatchObject({
        reboot: {
          status: "different-boot",
          observations: [
            { setting: "privacy.promotions", before: false, current: true, status: "drift" },
            { setting: "privacy.adCookie", before: false, current: false, status: "unchanged" },
          ],
        },
      });
      expect(yield* Ref.get(writes)).toEqual([
        ["promotions", false],
        ["adCookie", false],
      ]);
      expect(output.join()).not.toContain(firstBoot);
      expect(output.join()).not.toContain(nextBoot);
      expect(output.join()).not.toContain("private-host-key");
    }),
  }));

test("a deferred request schedules nothing before or after a reset and leaves explicit recovery available", () =>
  EffectTest.run({
    layer: BunServices.layer,
    effect: Effect.gen(function* () {
      const { run, boot, settings, writes, profile } = yield* fixture;
      yield* Effect.promise(() =>
        Bun.write(
          profile,
          '{"version":1,"privacy":{"promotions":false,"adCookie":false},"enforcement":{"afterBoot":"deferred"}}',
        ),
      );
      yield* run("plan");
      yield* run("apply");
      yield* run("status", "--record-reboot-baseline");
      yield* Ref.update(settings, (current) => ({ ...current, promotions: true }));
      yield* Ref.set(boot, nextBoot);
      yield* run("plan");
      yield* run("status");
      yield* run("restore", "--dry-run");
      yield* run("status");
      expect(yield* Ref.get(writes)).toEqual([
        ["promotions", false],
        ["adCookie", false],
      ]);
      yield* run("apply");
      yield* run("status");
      yield* run("restore");
      const output = yield* TestConsole.logLines;
      const enforcement = {
        requested: "deferred",
        effective: "manual",
        scheduled: [],
        removal: "none",
      };
      const [unverified, , , observed, status, restore, afterPreview, , afterApply] = output.map(
        (line): unknown => JSON.parse(String(line)),
      );
      expect(unverified).toMatchObject({
        enforcement: { ...enforcement, reason: "no-observed-reset" },
      });
      for (const report of [observed, status, afterPreview]) {
        expect(report).toMatchObject({
          enforcement: { ...enforcement, reason: "startup-unverified" },
          reboot: {
            status: "different-boot",
            observations: [
              { setting: "privacy.promotions", status: "drift" },
              { setting: "privacy.adCookie", status: "unchanged" },
            ],
          },
        });
      }
      expect(restore).toMatchObject({ managedEnforcement: "none", dryRun: true });
      expect(afterApply).toMatchObject({
        reboot: { status: "no-baseline", observations: [] },
        enforcement: { ...enforcement, reason: "no-observed-reset" },
      });
      expect(yield* Ref.get(writes)).toEqual([
        ["promotions", false],
        ["adCookie", false],
        ["promotions", false],
        ["promotions", true],
        ["adCookie", true],
      ]);
    }),
  }));

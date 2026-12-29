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
import { Ssh, type SshProbe, type SshReply } from "./modules/ssh/main";
import { WebOs } from "./modules/web-os/main";

const tempDirectory = Effect.acquireRelease(
  Effect.promise(() => mkdtemp(join(tmpdir(), "homescreen-updates-"))),
  (path) => Effect.promise(() => rm(path, { recursive: true, force: true })),
);

const fixture = Effect.gen(function* () {
  const directory = yield* tempDirectory;
  const profile = join(directory, "profile.json");
  yield* Effect.promise(() => Bun.write(profile, '{"version":1,"updates":{"firmware":false}}'));
  const device = Redacted.make("private-verified-host-key");
  const automaticUpdate = yield* Ref.make<boolean | null>(true);
  const localHosts = yield* Ref.make<"notObserved" | "blocked">("notObserved");
  const webOs = Layer.mock(WebOs, {
    identify: Effect.succeed(device),
    observeUpdateProtection: () =>
      Ref.get(localHosts).pipe(
        Effect.map((hosts) => ({
          homebrewFlag: true,
          localHosts: hosts,
          changedThisBoot: hosts === "notObserved",
          softwareUpdateEnable: false,
        })),
      ),
    observeSetting: (setting) =>
      Effect.gen(function* () {
        const value = yield* Ref.get(automaticUpdate);
        if (setting === "autoUpdate" && value !== null)
          return { device, observation: { status: "available", value } } as const;
        return {
          device,
          observation: {
            status: "unsupported",
            reason: setting === "autoUpdate" ? "not-supported" : "irreversible-side-effects",
          },
        } as const;
      }),
    setSetting: (setting, { before, value }) =>
      Effect.gen(function* () {
        expect(setting).toBe("autoUpdate");
        expect(yield* Ref.get(automaticUpdate)).toBe(before);
        yield* Ref.set(automaticUpdate, value);
      }),
  });
  const run = (command: "plan" | "apply" | "restore" | "status", ...flags: string[]) =>
    Command.runWith(
      createCommand(() => webOs),
      { version: "0.0.0" },
    )([
      command,
      "--state-dir",
      directory,
      "--json",
      ...(command === "plan" || command === "apply" ? ["--profile", profile] : []),
      ...flags,
    ]);
  return { run, automaticUpdate, localHosts };
});

test("firmware protection plans LG Auto Update independently and restores its first original", () =>
  EffectTest.run({
    layer: BunServices.layer,
    effect: Effect.gen(function* () {
      const { automaticUpdate, run } = yield* fixture;
      yield* run("plan");
      expect(yield* Ref.get(automaticUpdate)).toBe(true);
      yield* run("apply");
      expect(yield* Ref.get(automaticUpdate)).toBe(false);
      yield* run("restore");
      expect(yield* Ref.get(automaticUpdate)).toBe(true);
      const [plan, applied, restored] = yield* TestConsole.logLines;
      expect(JSON.parse(String(plan))).toMatchObject({
        blocked: false,
        operations: [
          {
            setting: "updates.autoUpdate",
            status: "change-required",
            current: true,
            desired: false,
          },
          { setting: "updates.homebrew", operation: "skip", reason: "irreversible-side-effects" },
        ],
      });
      expect(JSON.parse(String(applied))).toMatchObject({
        operations: [{ setting: "updates.autoUpdate", status: "compliant" }, { operation: "skip" }],
      });
      expect(JSON.parse(String(restored))).toMatchObject({
        operations: [{ setting: "updates.autoUpdate", status: "restored", original: true }],
      });
    }),
  }));

test("status separates pre-existing Homebrew blocking, reboot evidence and DNS sources", () =>
  EffectTest.run({
    layer: BunServices.layer,
    effect: Effect.gen(function* () {
      const { run, automaticUpdate, localHosts } = yield* fixture;
      yield* Ref.set(automaticUpdate, null);
      yield* run("plan");
      yield* run("apply");
      yield* run("status", "--external-dns-evidence", "blocked");
      yield* Ref.set(localHosts, "blocked");
      yield* run("status", "--tv-dns-evidence", "mixed");
      yield* run("restore");
      yield* run("status");
      const output = yield* TestConsole.logLines;
      expect(output.map((line): unknown => JSON.parse(String(line)))).toMatchObject([
        { operations: [{ status: "unsupported", operation: "skip" }, { operation: "skip" }] },
        { operations: [{ operation: "skip" }, { operation: "skip" }] },
        {
          autoUpdate: "unknown",
          homebrewFlag: true,
          homebrew: "pendingReboot",
          localHosts: "notObserved",
          dns: "unverified",
          externalDns: "blocked",
          softwareUpdateEnable: "disabled",
        },
        {
          homebrew: "observedBlocked",
          localHosts: "blocked",
          dns: "mixed",
          externalDns: "unverified",
        },
        { status: "unmanaged" },
        { homebrew: "observedBlocked", homebrewFlag: true, dns: "unverified" },
      ]);
      expect(output.join()).not.toContain("private-verified-host-key");
      expect(output.join()).toContain("security updates");
    }),
  }));

test("the read-only webOS adapter decodes update evidence and cannot apply TV writes", () =>
  EffectTest.run({
    layer: BunServices.layer,
    effect: Effect.gen(function* () {
      const directory = yield* tempDirectory;
      const profile = join(directory, "profile.json");
      yield* Effect.promise(() => Bun.write(profile, '{"version":1,"updates":{"firmware":false}}'));
      const hostKey = Redacted.make("private-ssh-derived-identity");
      const automaticUpdate = yield* Ref.make("on");
      const reply = (stdout: string): SshReply => ({ stdout, exitCode: 0, hostKey });
      const settings = (fields: object) =>
        reply(JSON.stringify({ returnValue: true, settings: fields }));
      const readings: Partial<Record<SshProbe, Effect.Effect<SshReply>>> = {
        profileIdentity: Effect.succeed(reply("0")),
        automaticUpdate: Ref.get(automaticUpdate).pipe(
          Effect.map((value) => settings({ automaticUpdate: value })),
        ),
        softwareUpdateEnable: Effect.succeed(settings({ softwareUpdateEnable: false })),
        homebrewUpdateConfig: Effect.succeed(
          reply('{"returnValue":true,"root":true,"blockUpdates":true,"failsafe":false}'),
        ),
        localUpdateHosts: Effect.succeed(reply("snu.lge.com 127.0.0.1\nsu.lge.com ::1\n")),
        homebrewUpdateBoot: Effect.succeed(reply("1670000000\n1660000000")),
      };
      const ssh = Layer.succeed(Ssh, {
        read: (probe) => readings[probe] ?? Effect.die(`Unexpected probe: ${probe}`),
      });
      const run = Command.runWith(
        createCommand(() => WebOs.layerNoDeps.pipe(Layer.provide(ssh))),
        { version: "0.0.0" },
      );
      const common = ["--state-dir", directory, "--json"];
      const args = ["--profile", profile, ...common];
      yield* run(["plan", ...args]);
      expect((yield* Effect.flip(run(["apply", ...args]))).message).toContain(
        "TV writes are disabled",
      );
      yield* Ref.set(automaticUpdate, "unexpected");
      yield* run(["plan", ...args]);
      yield* run(["status", ...common]);
      const output = yield* TestConsole.logLines;
      expect(output.map((line): unknown => JSON.parse(String(line)))).toMatchObject([
        {
          operations: [
            { current: true, operation: "set" },
            { setting: "updates.homebrew", current: true, operation: "skip" },
          ],
        },
        { error: "writes-disabled" },
        { operations: [{ operation: "skip", reason: "invalid-response" }, { operation: "skip" }] },
        {
          autoUpdate: "unknown",
          softwareUpdateEnable: "disabled",
          homebrew: "configuredUnverified",
          localHosts: "partial",
          dns: "unverified",
        },
      ]);
      expect(output.join()).not.toContain("private-ssh-derived-identity");
    }),
  }));

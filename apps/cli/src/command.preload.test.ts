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
import { Ssh, type SshProbe } from "./modules/ssh/main";
import {
  SettingWriteFailed,
  WebOs,
  type SettingChange,
  type SettingName,
} from "./modules/web-os/main";

const browser = "com.webos.app.browser";
const assistant = "com.webos.app.googleassistant";
const tips = "com.webos.app.tips";
const liveTv = "com.webos.app.livetv";
const device = Redacted.make("private-simulated-tv");
const stateDirectory = Effect.acquireRelease(
  Effect.promise(() => mkdtemp(join(tmpdir(), "homescreen-preload-test-"))),
  (directory) => Effect.promise(() => rm(directory, { recursive: true, force: true })),
);

test("plan distinguishes persistent, runtime-only and uninstalled preload controls", () =>
  EffectTest.run({
    layer: BunServices.layer,
    effect: Effect.gen(function* () {
      const directory = yield* stateDirectory;
      const profile = join(directory, "living-room.json");
      yield* Effect.promise(() =>
        Bun.write(
          profile,
          '{"version":1,"preloading":{"browser":false,"assistant":false,"tips":false}}',
        ),
      );
      const scenario = yield* Ref.make<"supported" | "missing-api" | "unknown-config">("supported");
      const probes: SshProbe[] = [];
      const run = Command.runWith(
        createCommand(() =>
          WebOs.layerNoDeps.pipe(
            Layer.provide(
              Layer.mock(Ssh, {
                read: (probe) =>
                  Ref.get(scenario).pipe(
                    Effect.map((state) => {
                      probes.push(probe);
                      const replies: Record<string, unknown> = {
                        installedApps: {
                          returnValue: true,
                          apps: [{ id: browser }, { id: assistant }],
                        },
                        preloadPolicies:
                          state === "missing-api"
                            ? { returnValue: false, errorText: "Unknown method" }
                            : {
                                returnValue: true,
                                applications: [browser, assistant, tips, liveTv].map((id) => ({
                                  id,
                                  isEnabled: true,
                                  isAllowed: true,
                                })),
                              },
                        preloadConfiguration: {
                          allowedApps:
                            state === "unknown-config"
                              ? { [browser]: "unrecognized-value" }
                              : { [browser]: true, [tips]: true, [liveTv]: true },
                          privateMetadata: "unchanged",
                        },
                      };
                      return {
                        stdout:
                          probe === "profileIdentity"
                            ? "0\n"
                            : JSON.stringify(replies[probe] ?? {}),
                        exitCode: 0,
                        hostKey: device,
                      };
                    }),
                  ),
              }),
            ),
          ),
        ),
        { version: "0.0.0" },
      );
      const args = ["--profile", profile, "--state-dir", directory, "--json"];
      yield* run(["plan", ...args]);
      expect(probes).toEqual([
        "profileIdentity",
        "installedApps",
        "preloadPolicies",
        "preloadConfiguration",
      ]);
      expect((yield* Effect.flip(run(["apply", ...args]))).message).toContain(
        "writes are disabled",
      );
      const [plan] = yield* TestConsole.logLines;
      expect(JSON.parse(String(plan))).toMatchObject({
        blocked: false,
        operations: [
          { setting: "preloading.browser.persistent", operation: "set" },
          { setting: "preloading.browser.runtime", operation: "set" },
          { setting: "preloading.assistant.persistent", status: "unsupported", operation: "skip" },
          { setting: "preloading.assistant.runtime", operation: "set" },
          { setting: "preloading.tips.persistent", status: "unsupported", operation: "skip" },
          { setting: "preloading.tips.runtime", status: "unsupported", operation: "skip" },
        ],
      });
      expect(plan).not.toMatch(/com\.webos|private/);
      yield* Ref.set(scenario, "missing-api");
      yield* run(["plan", ...args]);
      yield* Ref.set(scenario, "unknown-config");
      yield* run(["plan", ...args]);
      const [, , unsupported, unknown] = yield* TestConsole.logLines;
      const unsupportedOperations: unknown = expect.arrayContaining([
        expect.objectContaining({
          setting: "preloading.browser.persistent",
          operation: "skip",
          status: "unsupported",
        }),
        expect.objectContaining({
          setting: "preloading.browser.runtime",
          operation: "skip",
          status: "unsupported",
        }),
      ]);
      expect(JSON.parse(String(unsupported))).toMatchObject({ operations: unsupportedOperations });
      const unknownOperations: unknown = expect.arrayContaining([
        expect.objectContaining({
          setting: "preloading.browser.persistent",
          operation: "skip",
          status: "unknown",
        }),
        expect.objectContaining({ setting: "preloading.browser.runtime", operation: "set" }),
      ]);
      expect(JSON.parse(String(unknown))).toMatchObject({ operations: unknownOperations });
    }),
  }));

test("compare reports residual apps separately across a reboot and restore recovers individual fields", () =>
  EffectTest.run({
    layer: BunServices.layer,
    effect: Effect.gen(function* () {
      const directory = yield* stateDirectory;
      const profile = join(directory, "living-room.json");
      yield* Effect.promise(() =>
        Bun.write(profile, '{"version":1,"preloading":{"browser":false,"assistant":false}}'),
      );
      const original = {
        browserRuntime: true,
        assistantRuntime: true,
        configuration: { allowedApps: { [browser]: true, [liveTv]: true }, metadata: "private" },
      };
      const tv = yield* Ref.make(original);
      const ssh = Layer.mock(Ssh, {
        read: (probe) =>
          Ref.get(tv).pipe(
            Effect.map((state) => {
              const replies: Record<string, unknown> = {
                system: {
                  returnValue: true,
                  modelName: "OLED77C3PUA",
                  firmwareVersion: "43.22.04",
                  sdkVersion: "11.2.0",
                },
                installedApps: {
                  returnValue: true,
                  apps: [browser, assistant, liveTv].map((id) => ({ id })),
                },
                runningApps: {
                  returnValue: true,
                  running: [browser, liveTv, "private.app"].map((id) => ({ id })),
                },
                preloadPolicies: {
                  returnValue: true,
                  applications: [
                    { id: browser, isEnabled: state.browserRuntime, isAllowed: true },
                    { id: assistant, isEnabled: state.assistantRuntime },
                    { id: liveTv, isEnabled: true },
                  ],
                },
                preloadConfiguration: state.configuration,
              };
              return {
                stdout: probe === "profileIdentity" ? "0\n" : JSON.stringify(replies[probe] ?? {}),
                exitCode: 0,
                hostKey: device,
              };
            }),
          ),
      });
      const writable = Layer.effect(
        WebOs,
        Effect.map(WebOs, (webOs) => ({
          ...webOs,
          setSetting: (setting: typeof SettingName.Type, change: SettingChange) => {
            const { value } = change;
            if (setting === "preloading.browser.persistent") {
              return Ref.update(tv, (state) => ({
                ...state,
                configuration: {
                  ...state.configuration,
                  allowedApps: { ...state.configuration.allowedApps, [browser]: value },
                },
              }));
            }
            if (setting === "preloading.browser.runtime")
              return Ref.update(tv, (state) => ({ ...state, browserRuntime: value }));
            if (setting === "preloading.assistant.runtime")
              return Ref.update(tv, (state) => ({ ...state, assistantRuntime: value }));
            return Effect.fail(new SettingWriteFailed({ reason: "write-unconfirmed" }));
          },
        })),
      ).pipe(Layer.provide(WebOs.layerNoDeps), Layer.provide(ssh));
      const run = Command.runWith(
        createCommand(() => writable),
        { version: "0.0.0" },
      );
      const profileArgs = ["--profile", profile, "--state-dir", directory, "--json"];
      const performance = [
        "inspect",
        "performance",
        "--host",
        "private-host",
        "--state-root",
        directory,
        "--workload",
        "cold-idle",
        "--json",
      ];
      yield* run([...performance, "--save", "baseline"]);
      yield* run(["plan", ...profileArgs]);
      yield* run(["apply", ...profileArgs]);
      yield* run([...performance, "--compare", "baseline"]);
      yield* Ref.update(tv, (state) => ({
        ...state,
        assistantRuntime: true,
        configuration: { ...state.configuration, metadata: "edited later" },
      }));
      yield* run(["status", ...profileArgs]);
      yield* run([...performance, "--compare", "baseline"]);
      yield* run(["restore", "--state-dir", directory, "--json"]);
      const output = (yield* TestConsole.logLines).map((line): unknown => JSON.parse(String(line)));
      const afterApply: unknown = expect.arrayContaining([
        {
          target: "browser",
          control: "persistent",
          runtimeEnabled: false,
          persistentAllowed: false,
          appManagerRunning: true,
        },
        {
          target: "assistant",
          control: "runtime-only",
          runtimeEnabled: false,
          persistentAllowed: null,
          appManagerRunning: false,
        },
        {
          target: "live-tv",
          control: "unsupported",
          runtimeEnabled: true,
          persistentAllowed: true,
          appManagerRunning: true,
        },
      ]);
      expect(output[3]).toMatchObject({
        comparison: { status: "comparable" },
        preloading: { current: afterApply },
      });
      const drift: unknown = expect.arrayContaining([
        expect.objectContaining({ setting: "preloading.assistant.runtime", status: "drift" }),
      ]);
      expect(output[4]).toMatchObject({ operations: drift });
      const afterReboot: unknown = expect.arrayContaining([
        expect.objectContaining({
          target: "browser",
          runtimeEnabled: false,
          persistentAllowed: false,
        }),
        expect.objectContaining({
          target: "assistant",
          runtimeEnabled: true,
          persistentAllowed: null,
        }),
      ]);
      const baselineSummary: unknown = expect.any(Array);
      expect(output[5]).toMatchObject({
        preloading: { baseline: baselineSummary, current: afterReboot },
      });
      expect(JSON.stringify(output)).not.toMatch(/private|com\.webos|cold-idle/);
      expect(yield* Ref.get(tv)).toEqual({
        ...original,
        configuration: { ...original.configuration, metadata: "edited later" },
      });
    }),
  }));

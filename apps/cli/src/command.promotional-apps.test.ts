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
import { Ssh, type SshShape } from "./modules/ssh/main";
import { WebOs } from "./modules/web-os/main";

const appList = "/var/preferences/com.webos.applicationManager/blockedAppList/US.json";
const systemList = "/var/preferences/com.webos.applicationManager/blockedSystemAppList/US.json";
const brandShop = "com.webos.app.brandshop";
const storeDemo = "com.webos.app.store-demo";
const secondaryApp = "com.example.already-blocked";
const laterApp = "com.example.later";

const fixture = Effect.gen(function* () {
  const directory = yield* Effect.acquireRelease(
    Effect.promise(() => mkdtemp(join(tmpdir(), "homescreen-promotional-apps-"))),
    (path) => Effect.promise(() => rm(path, { recursive: true, force: true })),
  );
  const profile = join(directory, "profile.json");
  yield* Effect.promise(() =>
    Bun.write(profile, '{"version":1,"applications":{"hidePromotionalApps":true}}'),
  );
  const identity = Redacted.make("private-simulated-host-key");
  const files = yield* Ref.make<Record<string, string>>({
    [appList]: JSON.stringify({ blocked_applist: [secondaryApp], mode: { keep: 7 } }),
    [systemList]: JSON.stringify({ blocked_system_applist: [storeDemo] }),
  });
  const setFile = (path: string, document: unknown) =>
    Ref.update(files, (current) => ({ ...current, [path]: JSON.stringify(document) }));
  const suppressWrite = yield* Ref.make(false);
  const listReads = yield* Ref.make(0);
  const ssh: SshShape = {
    read: (probe) =>
      Effect.gen(function* () {
        let stdout = "0\n";
        if (probe === "installedApps") {
          stdout = JSON.stringify({
            returnValue: true,
            apps: [brandShop, storeDemo, "com.webos.app.settings", "com.example.user"].map(
              (id) => ({ id }),
            ),
          });
        }
        if (probe === "promotionalBlockLists") {
          yield* Ref.update(listReads, (count) => count + 1);
          const current = yield* Ref.get(files);
          stdout = Object.entries(current)
            .map(([path, document]) => `\x1e${path}\x1f${document}`)
            .join("");
        }
        return { stdout, hostKey: identity, exitCode: 0 };
      }),
    compareAndSwapPromotionalList: (edit) =>
      Effect.gen(function* () {
        const { device, path, before, after } = edit;
        expect(device).toEqual(identity);
        const current = yield* Ref.get(files);
        expect(current[path]).toBe(before);
        if (!(yield* Ref.get(suppressWrite))) yield* Ref.set(files, { ...current, [path]: after });
      }),
  };
  const runWith = (adapter: SshShape) => {
    const webOs = WebOs.layerNoDeps.pipe(Layer.provide(Layer.succeed(Ssh, adapter)));
    return (command: "plan" | "apply" | "status" | "restore", ...flags: string[]) =>
      Command.runWith(
        createCommand(() => webOs),
        { version: "0.0.0" },
      )([
        command,
        "--state-dir",
        join(directory, "state"),
        ...(command === "restore" || command === "status" ? [] : ["--profile", profile]),
        ...flags,
      ]);
  };
  return {
    run: runWith(ssh),
    runReadOnly: runWith({ read: ssh.read }),
    files,
    setFile,
    suppressWrite,
    listReads,
  };
});

test("promotional app membership round-trips both regional lists and preserves later edits", () =>
  EffectTest.run({
    layer: BunServices.layer,
    effect: Effect.gen(function* () {
      const { run, files, setFile, listReads } = yield* fixture;
      yield* run("plan");
      const preview = (yield* TestConsole.logLines).join("\n");
      expect(preview).toContain("Brand Shop (US application list): visible → hidden");
      expect(preview).toContain("Store Demo (US system list): hidden → hidden");
      expect(preview).toContain("Sync Demo");
      expect(preview).toContain("not installed");
      yield* Ref.set(listReads, 0);
      yield* run("status");
      expect(yield* Ref.get(listReads)).toBe(1);
      yield* run("apply");
      yield* run("apply");
      const applied = yield* Ref.get(files);
      expect(applied[appList]).toBe(
        JSON.stringify({
          blocked_applist: [secondaryApp, brandShop, storeDemo],
          mode: { keep: 7 },
        }),
      );
      expect(applied[systemList]).toBe(
        JSON.stringify({ blocked_system_applist: [storeDemo, brandShop] }),
      );
      const unrelated = '"mode": { "keep": 9007199254740993 }, "nested": {"blocked_applist":[]}';
      yield* Ref.update(files, (current) => ({
        ...current,
        [appList]: `{\n  "blocked_applist": ${JSON.stringify([secondaryApp, brandShop, storeDemo, laterApp])},\n  ${unrelated}\n}`,
      }));
      yield* setFile(systemList, { blocked_system_applist: [storeDemo, laterApp, brandShop] });
      yield* run("restore", "--dry-run");
      yield* run("restore");
      const restored = yield* Ref.get(files);
      expect(restored[appList]).toBe(
        `{\n  "blocked_applist": ${JSON.stringify([secondaryApp, laterApp])},\n  ${unrelated}\n}`,
      );
      expect(restored[systemList]).toBe(
        JSON.stringify({ blocked_system_applist: [storeDemo, laterApp] }),
      );
    }),
  }));

test("a newly reviewed region cannot replace the region pinned by previous changes", () =>
  EffectTest.run({
    layer: BunServices.layer,
    effect: Effect.gen(function* () {
      const { run, files } = yield* fixture;
      yield* run("plan");
      yield* run("apply");
      const moved = {
        [appList.replace("US.json", "CA.json")]: '{"blocked_applist":[]}',
        [systemList.replace("US.json", "CA.json")]: '{"blocked_system_applist":[]}',
      };
      yield* Ref.set(files, moved);
      expect((yield* Effect.flip(run("plan"))).message).toContain("conflict");
      expect((yield* Effect.flip(run("apply"))).message).toContain("conflict");
      expect((yield* Effect.flip(run("restore"))).message).toContain("unresolved");
      expect(yield* Ref.get(files)).toEqual(moved);
    }),
  }));

test.each([
  {
    name: "different regions across the two recognized list types",
    files: {
      [appList]: '{"blocked_applist":[]}',
      [systemList.replace("US.json", "CA.json")]: '{"blocked_system_applist":[]}',
    },
    reason: "ambiguous-block-lists",
  },
  {
    name: "duplicate JSON keys, including escaped names",
    files: {
      [appList]: '{"blocked_applist":[],"blocked_\\u0061pplist":["com.webos.app.brandshop"]}',
      [systemList]: '{"blocked_system_applist":[]}',
    },
    reason: "invalid-block-lists",
  },
])("plan and apply reject $name", (scenario) =>
  EffectTest.run({
    layer: BunServices.layer,
    effect: Effect.gen(function* () {
      const { run, files } = yield* fixture;
      const initial: Record<string, string> = { ...scenario.files };
      yield* Ref.set(files, initial);
      expect((yield* Effect.flip(run("plan", "--json"))).message).toContain("conflict");
      expect((yield* TestConsole.logLines).join("\n")).toContain(scenario.reason);
      expect((yield* Effect.flip(run("apply"))).message).toContain("conflict");
      expect(yield* Ref.get(files)).toEqual(initial);
    }),
  }),
);

test("a missing list is skipped and a simulated reboot reset is reported as drift", () =>
  EffectTest.run({
    layer: BunServices.layer,
    effect: Effect.gen(function* () {
      const { run, files } = yield* fixture;
      const reset = { [appList]: '{"blocked_applist":[]}' };
      yield* Ref.set(files, reset);
      yield* run("plan", "--json");
      expect((yield* TestConsole.logLines).join("\n")).toContain('"reason":"missing-block-list"');
      yield* run("apply");
      expect(Object.keys(yield* Ref.get(files))).toEqual([appList]);
      yield* Ref.set(files, reset);
      yield* run("status", "--json");
      const output = (yield* TestConsole.logLines).at(-1);
      expect(output).toContain('"setting":"applications.application.brandShop.US","current":false');
      expect(output).toContain('"status":"drift"');
    }),
  }));

test("membership writes remain disabled without an adapter and must verify after apply and restore", () =>
  EffectTest.run({
    layer: BunServices.layer,
    effect: Effect.gen(function* () {
      const { run, runReadOnly, files, suppressWrite } = yield* fixture;
      const original = yield* Ref.get(files);
      yield* runReadOnly("plan");
      expect((yield* Effect.flip(runReadOnly("apply"))).message).toContain("writes are disabled");
      expect(yield* Ref.get(files)).toEqual(original);
      yield* Ref.set(suppressWrite, true);
      expect((yield* Effect.flip(run("apply"))).message).toContain("did not verify");
      expect(yield* Ref.get(files)).toEqual(original);
      yield* Ref.set(suppressWrite, false);
      yield* run("apply");
      const applied = yield* Ref.get(files);
      yield* Ref.set(suppressWrite, true);
      expect((yield* Effect.flip(run("restore"))).message).toContain("did not verify");
      expect(yield* Ref.get(files)).toEqual(applied);
      yield* Ref.set(suppressWrite, false);
      yield* run("restore");
      expect(yield* Ref.get(files)).toEqual(original);
    }),
  }));

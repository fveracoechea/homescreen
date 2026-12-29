import { expect, test } from "bun:test";
import { chmod, mkdtemp, rm, stat } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { BunServices } from "@effect/platform-bun";
import { Deferred, Effect, Fiber, Layer, Redacted, Ref } from "effect";
import { Command } from "effect/cli";
import { TestConsole } from "effect/testing";
import { createCommand } from "./command";
import { EffectTest } from "./lib/effect-test";
import { SettingWriteFailed, WebOs, type SettingObservation } from "./modules/web-os/main";

const recoveryFixture = Effect.gen(function* () {
  const directory = yield* Effect.acquireRelease(
    Effect.promise(() => mkdtemp(join(tmpdir(), "homescreen-recovery-test-"))),
    (path) => Effect.promise(() => rm(path, { recursive: true, force: true })),
  );
  const stateDir = join(directory, "state");
  const profile = join(directory, "profile.json");
  const setProfile = (homePromotion: boolean) =>
    Effect.promise(() =>
      Bun.write(profile, JSON.stringify({ version: 1, privacy: { homePromotion } })),
    );
  yield* setProfile(false);
  const current = yield* Ref.make(true);
  const writes = yield* Ref.make<boolean[]>([]);
  const device = yield* Ref.make(Redacted.make("private-verified-host-key"));
  const unavailable = yield* Ref.make(false);
  const writeMode = yield* Ref.make<"normal" | "no-readback" | "lost-reply">("normal");
  const reachedWrite = yield* Deferred.make<void>();
  const pauseBeforeWrite = yield* Ref.make(false);
  const webOs = Layer.mock(WebOs, {
    identify: Ref.get(device),
    observeSetting: () =>
      Effect.gen(function* () {
        const observation: typeof SettingObservation.Type = (yield* Ref.get(unavailable))
          ? { status: "unknown", reason: "read-failed" }
          : { status: "available", value: yield* Ref.get(current) };
        return { device: yield* Ref.get(device), observation };
      }),
    setSetting: (_setting, { before, value, device: expected }) =>
      Effect.gen(function* () {
        expect(yield* Ref.get(current)).toBe(before);
        expect(yield* Ref.get(device)).toBe(expected);
        if (yield* Ref.get(pauseBeforeWrite)) {
          yield* Deferred.succeed(reachedWrite, undefined);
          return yield* Effect.never;
        }
        yield* Ref.update(writes, (recorded) => [...recorded, value]);
        const mode = yield* Ref.get(writeMode);
        if (mode !== "no-readback") yield* Ref.set(current, value);
        if (mode === "lost-reply")
          return yield* new SettingWriteFailed({ reason: "write-unconfirmed" });
      }),
  });
  const run = (command: "plan" | "apply" | "restore", ...flags: string[]) =>
    Command.runWith(
      createCommand(() => webOs),
      { version: "0.0.0" },
    )([
      command,
      "--state-dir",
      stateDir,
      "--json",
      ...(command === "restore" ? [] : ["--profile", profile]),
      ...flags,
    ]);
  return {
    run,
    current,
    writes,
    setProfile,
    stateDir,
    device,
    unavailable,
    writeMode,
    reachedWrite,
    pauseBeforeWrite,
  };
});

test("apply requires a reviewed plan, then restore recovers the first original after a CLI restart", () =>
  EffectTest.run({
    layer: BunServices.layer,
    effect: Effect.gen(function* () {
      const { run, current, writes, stateDir } = yield* recoveryFixture;
      expect((yield* Effect.flip(run("apply"))).message).toContain("Run homescreen plan");
      expect(yield* Ref.get(writes)).toEqual([]);
      yield* run("plan");
      yield* run("apply");
      expect(yield* Ref.get(current)).toBe(false);
      yield* run("apply");
      const beforePreview = yield* Effect.promise(() =>
        Promise.all(
          ["recovery.json", "recovery.json.bak"].map(async (name) => {
            const path = join(stateDir, name);
            expect((await stat(path)).mode & 0o777).toBe(0o600);
            return Bun.file(path).text();
          }),
        ),
      );
      yield* run("restore", "--dry-run");
      const afterPreview = yield* Effect.promise(() =>
        Promise.all(
          ["recovery.json", "recovery.json.bak"].map((name) =>
            Bun.file(join(stateDir, name)).text(),
          ),
        ),
      );
      expect(afterPreview).toEqual(beforePreview);
      expect(yield* Ref.get(writes)).toEqual([false]);
      yield* run("restore");
      yield* run("restore");
      expect(yield* Ref.get(current)).toBe(true);
      expect(yield* Ref.get(writes)).toEqual([false, true]);
      expect((yield* TestConsole.logLines).join()).not.toContain("private");
    }),
  }));

test("changed observations and revised profiles require review without losing the original", () =>
  EffectTest.run({
    layer: BunServices.layer,
    effect: Effect.gen(function* () {
      const { run, current, writes, setProfile } = yield* recoveryFixture;
      yield* run("plan");
      yield* Ref.set(current, false);
      expect((yield* Effect.flip(run("apply"))).message).toContain("Run homescreen plan");
      expect(yield* Ref.get(writes)).toEqual([]);
      yield* Ref.set(current, true);
      yield* run("apply");
      yield* setProfile(true);
      expect((yield* Effect.flip(run("apply"))).message).toContain("Run homescreen plan");
      yield* run("plan");
      yield* run("apply");
      yield* setProfile(false);
      yield* run("plan");
      yield* run("apply");
      yield* run("restore");
      expect(yield* Ref.get(current)).toBe(true);
      expect(yield* Ref.get(writes)).toEqual([false, true, false, true]);
    }),
  }));

test("wrong TV, private storage failure and corrupt history all prevent remote mutation", () =>
  EffectTest.run({
    layer: BunServices.layer,
    effect: Effect.gen(function* () {
      const { run, device, stateDir, writes } = yield* recoveryFixture;
      yield* run("plan");
      const originalDevice = yield* Ref.get(device);
      yield* Ref.set(device, Redacted.make("another-private-key"));
      expect((yield* Effect.flip(run("apply"))).message).toContain("does not match");
      yield* Ref.set(device, originalDevice);
      yield* Effect.promise(() => chmod(stateDir, 0o755));
      expect((yield* Effect.flip(run("apply"))).message).toContain("Could not safely access");
      yield* Effect.promise(() => chmod(stateDir, 0o700));
      yield* Effect.promise(() => Bun.write(join(stateDir, "recovery.json"), '{"version":42}'));
      expect((yield* Effect.flip(run("apply"))).message).toContain("is invalid");
      expect(yield* Ref.get(writes)).toEqual([]);
    }),
  }));

if (process.getuid?.() !== 0) {
  test("a denied atomic replacement prevents the remote write", () =>
    EffectTest.run({
      layer: BunServices.layer,
      effect: Effect.gen(function* () {
        const { run, stateDir, writes } = yield* recoveryFixture;
        yield* run("plan");
        yield* Effect.promise(() => chmod(stateDir, 0o500));
        const failure = yield* Effect.flip(run("apply")).pipe(
          Effect.ensuring(Effect.promise(() => chmod(stateDir, 0o700))),
        );
        expect(failure.message).toContain("Could not safely access or persist");
        expect(yield* Ref.get(writes)).toEqual([]);
        yield* run("apply");
        expect(yield* Ref.get(writes)).toEqual([false]);
      }),
    }));

  test("an acknowledged write with unexpected readback remains unresolved", () =>
    EffectTest.run({
      layer: BunServices.layer,
      effect: Effect.gen(function* () {
        const { run, unavailable, writeMode, current, writes } = yield* recoveryFixture;
        yield* run("plan");
        yield* Ref.set(writeMode, "no-readback");
        expect((yield* Effect.flip(run("apply"))).message).toContain("did not verify");
        expect(yield* Ref.get(current)).toBe(true);
        yield* Ref.set(unavailable, true);
        expect((yield* Effect.flip(run("apply"))).message).toContain("unresolved");
        expect((yield* Effect.flip(run("restore"))).message).toContain("unresolved");
        expect(yield* Ref.get(writes)).toEqual([false]);
        yield* Ref.set(unavailable, false);
        yield* Ref.set(writeMode, "normal");
        yield* run("apply");
        expect(yield* Ref.get(current)).toBe(false);
        yield* run("restore");
        expect(yield* Ref.get(current)).toBe(true);
      }),
    }));
}

test("interruption before the write releases the writer lock and rechecks the TV before retrying", () =>
  EffectTest.run({
    layer: BunServices.layer,
    effect: Effect.gen(function* () {
      const { run, current, writes, reachedWrite, pauseBeforeWrite } = yield* recoveryFixture;
      yield* run("plan");
      yield* Ref.set(pauseBeforeWrite, true);
      const pending = yield* run("apply").pipe(Effect.forkScoped);
      yield* Deferred.await(reachedWrite);
      expect((yield* Effect.flip(run("restore"))).message).toContain("Another command");
      yield* run("restore", "--dry-run");
      yield* Fiber.interrupt(pending);
      expect(yield* Ref.get(current)).toBe(true);
      expect(yield* Ref.get(writes)).toEqual([]);
      yield* Ref.set(pauseBeforeWrite, false);
      yield* run("apply");
      expect(yield* Ref.get(writes)).toEqual([false]);
      yield* run("restore");
      expect(yield* Ref.get(current)).toBe(true);
    }),
  }));

test("a lost reply is reconciled without repeating the write", () =>
  EffectTest.run({
    layer: BunServices.layer,
    effect: Effect.gen(function* () {
      const { run, current, writes, writeMode } = yield* recoveryFixture;
      yield* run("plan");
      yield* Ref.set(writeMode, "lost-reply");
      expect((yield* Effect.flip(run("apply"))).message).toContain("was not confirmed");
      expect(yield* Ref.get(current)).toBe(false);
      yield* run("apply");
      expect(yield* Ref.get(writes)).toEqual([false]);
      expect((yield* Effect.flip(run("restore"))).message).toContain("was not confirmed");
      expect(yield* Ref.get(current)).toBe(true);
      yield* run("restore");
      expect(yield* Ref.get(writes)).toEqual([false, true]);
    }),
  }));

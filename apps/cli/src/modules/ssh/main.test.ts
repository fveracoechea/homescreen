import { expect, test } from "bun:test";
import { BunServices } from "@effect/platform-bun";
import { Context, Deferred, Effect, Fiber, Layer } from "effect";
import { ChildProcess, ChildProcessSpawner } from "effect/process";
import { EffectTest } from "../../lib/effect-test";
import { Ssh } from "./main";

const fakeSsh = Layer.effect(
  ChildProcessSpawner.ChildProcessSpawner,
  Effect.gen(function* () {
    const platform = yield* ChildProcessSpawner.ChildProcessSpawner;
    const started = yield* Started;
    return ChildProcessSpawner.make((command) => {
      if (!ChildProcess.isStandardCommand(command)) return Effect.die("Expected a single process");
      return platform
        .spawn(
          ChildProcess.make(process.execPath, ["-e", "await Bun.sleep(30000)"], command.options),
        )
        .pipe(Effect.tap(({ pid }) => Deferred.succeed(started, pid)));
    });
  }),
);

class Started extends Context.Service<Started, Deferred.Deferred<ChildProcessSpawner.ProcessId>>()(
  "@homescreen/cli/ssh/main.test/Started",
) {
  static readonly layer = Layer.effect(this, Deferred.make<ChildProcessSpawner.ProcessId>());
}

test("SSH timeout kills and reaps a stalled OpenSSH process", () =>
  EffectTest.run({
    layer: Ssh.layer("simulated-tv").pipe(
      Layer.provide(Layer.succeed(Ssh.ReadTimeout, "1 second")),
      Layer.provide(fakeSsh),
      Layer.provideMerge(Started.layer),
      Layer.provide(BunServices.layer),
    ),
    effect: Effect.gen(function* () {
      const started = yield* Started;
      const ssh = yield* Ssh;
      const failure = yield* Effect.flip(ssh.read("identity"));
      expect(failure.reason).toBe("timeout");
      const pid = yield* Deferred.await(started);
      expect(() => process.kill(pid, 0)).toThrow();
    }),
  }));

test("interrupting a pending SSH read kills and reaps the process", () =>
  EffectTest.run({
    layer: Ssh.layer("simulated-tv").pipe(
      Layer.provide(fakeSsh),
      Layer.provideMerge(Started.layer),
      Layer.provide(BunServices.layer),
    ),
    effect: Effect.gen(function* () {
      const started = yield* Started;
      const ssh = yield* Ssh;
      const read = yield* Effect.forkScoped(ssh.read("identity"));
      const pid = yield* Deferred.await(started);
      yield* Fiber.interrupt(read);
      expect(() => process.kill(pid, 0)).toThrow();
    }),
  }));

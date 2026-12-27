import { expect, test } from "bun:test";
import { BunServices } from "@effect/platform-bun";
import { Effect, Layer, Ref } from "effect";
import { Command } from "effect/cli";
import { TestConsole } from "effect/testing";
import { createCommand } from "./command";
import { EffectTest } from "./lib/effect-test";
import { InspectionFailed, WebOs, type WebOsInspection } from "./modules/web-os/main";

const c3: WebOsInspection = {
  system: { status: "available", model: "OLED77C3PUA", firmware: "43.22.04", platform: "11.2.0" },
  homebrewChannel: { status: "available", version: "0.8.0" },
  homeChooser: { status: "available", version: "0.3.1", apiLevel: 3, root: true },
};

test("inspect reports the current TV and capabilities as shareable JSON", () =>
  EffectTest.run({
    layer: BunServices.layer,
    effect: Effect.gen(function* () {
      const device = yield* Ref.make(c3);
      const cli = createCommand(() => Layer.succeed(WebOs, { inspect: Ref.get(device) }));
      const run = Command.runWith(cli, { version: "0.0.0" });
      const args = ["inspect", "--host", "living-room-private", "--json"];
      yield* run(args);
      yield* Ref.update(device, (current): WebOsInspection => ({
        ...current,
        homeChooser: { status: "unavailable", reason: "not-ready" },
      }));
      yield* run(args);
      const output = yield* TestConsole.logLines;
      expect(output).toHaveLength(2);
      expect(JSON.parse(String(output[0]))).toEqual({
        connectivity: "reachable",
        access: "root",
        ...c3,
        launcherPermission: { status: "unknown" },
        defaultHome: { status: "unknown" },
      });
      expect(output[1]).toContain('"homeChooser":{"status":"unavailable","reason":"not-ready"}');
      expect(output.join()).not.toContain("living-room-private");
    }),
  }));

test("doctor distinguishes failed SSH access from missing TV prerequisites", () =>
  EffectTest.run({
    layer: BunServices.layer,
    effect: Effect.gen(function* () {
      const device = yield* Ref.make<Effect.Effect<WebOsInspection, InspectionFailed>>(
        Effect.succeed(c3),
      );
      const run = Command.runWith(
        createCommand(() =>
          Layer.succeed(WebOs, { inspect: Ref.get(device).pipe(Effect.flatten) }),
        ),
        { version: "0.0.0" },
      );
      const doctor = run(["doctor", "--host", "living-room"]);
      yield* doctor;
      for (const [reason, diagnostic] of [
        ["unreachable", "reach"],
        ["host-verification", "known_hosts"],
        ["unauthorized", "key"],
        ["insufficient-access", "root"],
      ] as const) {
        yield* Ref.set(device, Effect.fail(new InspectionFailed({ reason })));
        const failure = yield* Effect.flip(doctor);
        expect(failure.message).toContain(diagnostic);
      }
      yield* Ref.set(
        device,
        Effect.succeed({ ...c3, homebrewChannel: { status: "unavailable", reason: "missing" } }),
      );
      const failure = yield* Effect.flip(doctor);
      expect(failure.message).toContain("Homebrew Channel");
    }),
  }));

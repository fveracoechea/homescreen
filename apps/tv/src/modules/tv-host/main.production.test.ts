import { expect, test } from "bun:test";
import { Effect } from "effect";
import { EffectTest } from "../../testing/effect-test";
import { TvHost } from "./main";

test.each(["auto", "demo", "runtime"] as const)(
  "production %s cannot report simulated TV capabilities",
  async (mode) => {
    const host = { document: {}, location: { search: "" } };
    const selection = TvHost.select({ host, mode, allowDemo: false });
    expect(selection.kind).toBe("unsupported");
    const failure = await EffectTest.run({
      layer: TvHost.layerFor(selection),
      effect: Effect.gen(function* () {
        const tv = yield* TvHost;
        const check = yield* tv.check("netflix").pipe(Effect.flip);
        const launch = yield* tv.launch({ appId: "netflix" }).pipe(Effect.flip);
        const homeInfo = yield* tv.homeInfo.pipe(Effect.flip);
        return { check: check.reason, launch: launch.reason, homeInfo: homeInfo.reason };
      }),
    });
    expect(failure).toEqual({
      check: "UnsupportedHost",
      launch: "UnsupportedHost",
      homeInfo: "UnsupportedHost",
    });
  },
);

test("production uses the real webOS bridge when available", async () => {
  const calls: string[] = [];
  const selection = TvHost.select({
    allowDemo: false,
    host: {
      PalmSystem: {},
      PalmServiceBridge: class {
        onservicecallback = (_message: string) => {};
        call(uri: string) {
          calls.push(uri);
          this.onservicecallback('{"returnValue":true,"exist":false}');
        }
        cancel() {}
      },
    },
  });
  expect(selection.kind).toBe("native");
  await EffectTest.run({
    layer: TvHost.layerFor(selection),
    effect: Effect.gen(function* () {
      const tv = yield* TvHost;
      yield* tv.launch({ appId: "netflix" });
    }),
  });
  expect(calls).toEqual(["luna://com.webos.applicationManager/launch"]);
});

test("an explicit demo request cannot send native TV operations in production", () => {
  const selection = TvHost.select({
    allowDemo: false,
    host: {
      PalmSystem: {},
      PalmServiceBridge: class {
        onservicecallback = (_message: string) => {};
        call() {
          throw new Error("A demo must not call the TV");
        }
        cancel() {}
      },
    },
    mode: "demo",
  });
  expect(selection.kind).toBe("unsupported");
});

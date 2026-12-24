import "./testing/dom";
import { expect, test } from "bun:test";
import { Effect, Layer } from "effect";
import { TvHost } from "./modules/tv-host/main";
import { EffectTest } from "./testing/effect-test";

test("the production runtime cannot simulate installation or launch on a desktop", async () => {
  Object.defineProperty(globalThis, "__HOMESCREEN_MODE__", {
    value: "production",
    configurable: true,
  });
  try {
    const { runtime } = await import("./runtime");
    try {
      const result = await EffectTest.run({
        layer: Layer.succeedContext(await runtime.context()),
        effect: Effect.gen(function* () {
          const tv = yield* TvHost;
          const check = yield* Effect.flip(tv.check("netflix"));
          const launch = yield* Effect.flip(tv.launch({ appId: "netflix" }));
          return { check: check.reason, launch: launch.reason };
        }),
      });
      expect(result).toEqual({ check: "UnsupportedHost", launch: "UnsupportedHost" });
    } finally {
      await runtime.dispose();
    }
  } finally {
    Reflect.deleteProperty(globalThis, "__HOMESCREEN_MODE__");
  }
});

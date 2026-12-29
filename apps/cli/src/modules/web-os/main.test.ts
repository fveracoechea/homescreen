import { expect, test } from "bun:test";
import { Effect, Layer, Redacted } from "effect";
import { EffectTest } from "../../lib/effect-test";
import { Ssh } from "../ssh/main";
import { WebOs } from "./main";

test("a setting reply from a different native category is not accepted", () => {
  const device = Redacted.make("simulated-tv");
  return EffectTest.run({
    layer: WebOs.layerNoDeps.pipe(
      Layer.provide(
        Layer.mock(Ssh, {
          read: (probe) =>
            probe === "homePromotion"
              ? Effect.succeed({
                  exitCode: 0,
                  hostKey: device,
                  stdout:
                    '{"returnValue":true,"category":"option","settings":{"homePromotion":"on"}}',
                })
              : Effect.die(`Unexpected SSH probe: ${probe}`),
        }),
      ),
    ),
    effect: Effect.gen(function* () {
      const webOs = yield* WebOs;
      const result = yield* webOs.observeSetting("promotions");
      expect(result).toEqual({
        device,
        observation: { status: "unknown", reason: "invalid-response" },
      });
    }),
  });
});

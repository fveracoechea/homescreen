import { expect, test } from "bun:test";
import { Effect, Layer } from "effect";
import { EffectTest } from "../../lib/effect-test";
import { redactDetail } from "./redact";

test("detail redaction preserves expected not-found errors and strips provider failure details", () =>
  EffectTest.run({
    layer: Layer.empty,
    effect: Effect.gen(function* () {
      const missing = redactDetail(Effect.fail({ reason: "not-found" }), "Film", "42");
      expect(yield* Effect.flip(missing)).toMatchObject({ _tag: "MediaNotFound", id: "42" });
      const bad = Effect.fail({ reason: "invalid-response", secret: "private" });
      expect(yield* Effect.flip(redactDetail(bad, "Film", "42"))).not.toHaveProperty("secret");
      expect(yield* Effect.flip(redactDetail(bad, "Film", "42"))).toHaveProperty(
        "_tag",
        "MediaUnavailable",
      );
    }),
  }));

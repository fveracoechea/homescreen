import { expect, test } from "bun:test";
import { Effect, Layer } from "effect";
import { EffectTest } from "../../lib/effect-test";
import { redactDetail } from "./redact";

test("detail redaction preserves expected not-found errors and strips provider failure details", () =>
  EffectTest.run({
    layer: Layer.empty,
    effect: Effect.gen(function* () {
      const missing = redactDetail({
        read: Effect.fail({ reason: "not-found" }),
        procedure: "Film",
        id: "42",
      });
      expect(yield* Effect.flip(missing)).toMatchObject({ _tag: "MediaNotFound", id: "42" });
      const bad = Effect.fail({ reason: "invalid-response", secret: "private" });
      const failure = yield* Effect.flip(redactDetail({ read: bad, procedure: "Film", id: "42" }));
      expect(failure).not.toHaveProperty("secret");
      expect(failure).toHaveProperty("_tag", "MediaUnavailable");
    }),
  }));

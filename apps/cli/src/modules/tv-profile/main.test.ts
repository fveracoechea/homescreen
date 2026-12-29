import { expect, test } from "bun:test";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Effect, Layer, Redacted } from "effect";
import { EffectTest } from "../../lib/effect-test";
import { RecoveryJournal } from "../recovery-journal/main";
import { WebOs } from "../web-os/main";
import { decodeTvProfile, TvProfile } from "./main";

test("a Plan rejects observations from a different TV and records no review", () => {
  const device = Redacted.make("identified-tv");
  return EffectTest.run({
    layer: TvProfile.layerNoDeps.pipe(
      Layer.provideMerge(
        Layer.unwrap(
          Effect.acquireRelease(
            Effect.promise(() => mkdtemp(join(tmpdir(), "homescreen-profile-test-"))),
            (directory) => Effect.promise(() => rm(directory, { recursive: true, force: true })),
          ).pipe(Effect.map((directory) => RecoveryJournal.layer(directory))),
        ),
      ),
      Layer.provide(
        Layer.mock(WebOs, {
          identify: Effect.succeed(device),
          observeSetting: () =>
            Effect.succeed({
              device: Redacted.make("other-tv"),
              observation: { status: "available", value: true },
            }),
        }),
      ),
    ),
    effect: Effect.gen(function* () {
      const profiles = yield* TvProfile;
      const journal = yield* RecoveryJournal;
      const desired = yield* decodeTvProfile('{"version":1,"privacy":{"homePromotion":false}}');
      const failure = yield* Effect.flip(profiles.plan(desired));
      expect(failure).toMatchObject({ _tag: "TvProfile.ChangeFailed", reason: "conflict" });
      const state = yield* journal.read(device);
      expect(state.review).toBeNull();
    }),
  });
});

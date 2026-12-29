import { expect, test } from "bun:test";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Effect, Layer, Redacted } from "effect";
import { EffectTest } from "../../lib/effect-test";
import { RecoveryJournal } from "./main";

test("a persisted recovery intent is readable only for the journal's device", () =>
  EffectTest.run({
    layer: Layer.unwrap(
      Effect.acquireRelease(
        Effect.promise(() => mkdtemp(join(tmpdir(), "homescreen-journal-test-"))),
        (directory) => Effect.promise(() => rm(directory, { recursive: true, force: true })),
      ).pipe(Effect.map((directory) => RecoveryJournal.layer(directory))),
    ),
    effect: Effect.gen(function* () {
      const journal = yield* RecoveryJournal;
      const device = Redacted.make("original-tv");
      yield* Effect.gen(function* () {
        const writer = yield* (yield* journal.writer)(device);
        const staged = RecoveryJournal.changes.stage(writer.state, {
          setting: "promotions",
          action: "apply",
          before: true,
          target: false,
        });
        yield* writer.save(staged);
      }).pipe(Effect.scoped);

      const reopened = yield* journal.read(device);
      expect(reopened.settings).toEqual({
        promotions: {
          original: true,
          verified: null,
          pending: { action: "apply", before: true, target: false },
        },
      });
      const failure = yield* Effect.flip(journal.read(Redacted.make("another-tv")));
      expect(failure.reason).toBe("wrong-device");
    }),
  }));

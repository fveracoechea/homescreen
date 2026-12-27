import { DateTime, Effect } from "effect";
import { WebOs } from "../web-os/main";
import type { CaptureInput, PerformanceShape } from "./main";
import { performanceReport } from "./report";
import { snapshotStorage } from "./storage";

export const make = (stateRoot: string) =>
  Effect.gen(function* () {
    const webOs = yield* WebOs;
    const storage = snapshotStorage(stateRoot);

    const capture = Effect.fn("Performance.capture")(function* (input: CaptureInput) {
      const baseline =
        input.selection?.action === "compare" ? yield* storage.read(input.selection.name) : null;
      const capturedAt = yield* DateTime.now;
      const observation = yield* webOs.performance;
      const current = { version: 1, capturedAt, workload: input.workload, observation } as const;
      const saved = input.selection?.action === "save";
      if (input.selection?.action === "save") yield* storage.save(input.selection.name, current);
      const report = { current, baseline, saved };
      return input.json
        ? JSON.stringify(performanceReport.shareable(report))
        : performanceReport.format(report);
    });

    return { capture } satisfies PerformanceShape;
  });

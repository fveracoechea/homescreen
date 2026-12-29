import { isAbsolute } from "node:path";
import { Config, Console, Effect, Layer, Option } from "effect";
import { CliError, Command, Flag } from "effect/cli";
import { inspection } from "../inspection";
import { Performance, SnapshotName, Workload } from "../modules/performance/main";
import type { WebOs } from "../modules/web-os/main";

const snapshotDiagnostics = {
  "missing-baseline": "The named baseline snapshot does not exist.",
  "invalid-snapshot": "The snapshot is invalid or uses an unsupported version.",
  "snapshot-exists": "A snapshot already has this name. Choose another name.",
  "storage-unavailable": "Snapshot storage is unavailable. Check access to the private state root.",
};

interface PerformanceCommandInput<R> {
  readonly host: Flag.Flag<string>;
  readonly json: Flag.Flag<boolean>;
  readonly webOsLayer: (host: string) => Layer.Layer<WebOs, never, R>;
}

export function performanceCommand<R>(input: PerformanceCommandInput<R>) {
  const config = {
    host: input.host,
    json: input.json,
    stateRoot: Flag.String("state-root").pipe(
      Flag.withDescription("Absolute private state root (or set HOMESCREEN_STATE_ROOT)"),
      Flag.filter(isAbsolute, () => "Use an absolute state root."),
      Flag.withFallbackConfig(Config.String("HOMESCREEN_STATE_ROOT")),
      Flag.optional,
    ),
    workload: Flag.String("workload").pipe(
      Flag.withDescription("Label for an operator-controlled, repeatable workload"),
      Flag.withSchema(Workload),
      Flag.optional,
    ),
    save: Flag.String("save").pipe(
      Flag.withDescription("Save this observation under a new snapshot name"),
      Flag.withSchema(SnapshotName),
      Flag.optional,
    ),
    compare: Flag.String("compare").pipe(
      Flag.withDescription("Compare this observation to the named snapshot"),
      Flag.withSchema(SnapshotName),
      Flag.optional,
    ),
  };
  return Command.make("performance", config, ({ json, save, compare, workload, stateRoot }) =>
    Effect.gen(function* () {
      if (Option.isSome(save) && Option.isSome(compare)) {
        return yield* new CliError.UserError({ cause: "Choose either --save or --compare." });
      }
      const selected = Option.orElse(
        Option.map(save, (name) => ({ action: "save" as const, name })),
        () => Option.map(compare, (name) => ({ action: "compare" as const, name })),
      ).pipe(Option.getOrNull);
      if (selected && (Option.isNone(stateRoot) || !isAbsolute(stateRoot.value))) {
        return yield* new CliError.UserError({
          cause: "Configure an absolute private state root.",
        });
      }
      const performance = yield* Performance;
      const result = yield* performance
        .capture({
          selection: selected,
          workload: Option.getOrNull(workload),
          json,
        })
        .pipe(
          Effect.catchTags({
            "WebOs.InspectionFailed": ({ reason }) => inspection.reportFailure({ json, reason }),
            "Performance.SnapshotFailed": ({ reason }) =>
              Effect.gen(function* () {
                if (json) yield* Console.log(JSON.stringify({ error: reason }));
                return yield* new CliError.UserError({ cause: snapshotDiagnostics[reason] });
              }),
          }),
        );
      yield* Console.log(result);
    }),
  ).pipe(
    Command.withDescription("Observe TV resources, save a named snapshot or compare to a baseline"),
    Command.provide(({ host, stateRoot }) =>
      Performance.layerNoDeps(Option.getOrElse(stateRoot, () => "")).pipe(
        Layer.provide(input.webOsLayer(host)),
      ),
    ),
  );
}

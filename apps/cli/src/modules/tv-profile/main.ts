import { Context, Effect, Layer } from "effect";
import { WebOs, type InspectionFailed, type WebOsInspection } from "../web-os/main";
import { makeRecovery } from "./recovery";

export type { Plan, PlanReport } from "./plan";

export { ChangeFailed, ExecutionFailed, ProfileInputFailed, type ExecutionCause } from "./errors";

export type { RestoreReport } from "./recovery";

export { decodeTvProfile, profileEditorSchema, type Profile } from "./schemas";

export interface Inspection extends WebOsInspection {
  readonly connectivity: "reachable";
  readonly access: "root";
  readonly launcherPermission: { readonly status: "unknown" };
  readonly defaultHome: { readonly status: "unknown" };
}

interface TvProfileShape extends Effect.Success<typeof makeRecovery> {
  readonly inspect: Effect.Effect<Inspection, InspectionFailed>;
}

export class TvProfile extends Context.Service<TvProfile, TvProfileShape>()(
  "homescreen/modules/tv-profile/TvProfile",
) {
  static readonly layerNoDeps = Layer.effect(
    this,
    Effect.gen(function* () {
      const webOs = yield* WebOs;
      return {
        ...(yield* makeRecovery),
        inspect: webOs.inspect.pipe(
          Effect.map((observed): Inspection => ({
            connectivity: "reachable",
            access: "root",
            system: observed.system,
            homebrewChannel: observed.homebrewChannel,
            homeChooser: observed.homeChooser,
            launcherPermission: { status: "unknown" },
            defaultHome: { status: "unknown" },
          })),
        ),
      } satisfies TvProfileShape;
    }),
  );
}

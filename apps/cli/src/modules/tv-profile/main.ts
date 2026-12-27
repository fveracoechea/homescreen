import { Context, Effect, Layer } from "effect";
import { WebOs, type InspectionFailed, type WebOsInspection } from "../web-os/main";
import { planProfile, type Plan } from "./plan";
import { makeRecovery } from "./recovery";
import type { Profile } from "./schemas";

export type { Plan, PlanReport } from "./plan";

export { ChangeFailed, ProfileInputFailed } from "./errors";

export type { RestoreReport } from "./recovery";

export { decodeTvProfile, profileEditorSchema, type Profile } from "./schemas";

export interface Inspection extends WebOsInspection {
  readonly connectivity: "reachable";
  readonly access: "root";
  readonly launcherPermission: { readonly status: "unknown" };
  readonly defaultHome: { readonly status: "unknown" };
}

interface TvProfileShape extends Effect.Success<ReturnType<typeof makeRecovery>> {
  readonly inspect: Effect.Effect<Inspection, InspectionFailed>;
  readonly plan: (profile: Profile) => Effect.Effect<Plan, InspectionFailed>;
}

export class TvProfile extends Context.Service<TvProfile, TvProfileShape>()(
  "homescreen/modules/tv-profile/TvProfile",
) {
  static readonly layerNoDeps = Layer.effect(
    this,
    Effect.gen(function* () {
      const webOs = yield* WebOs;
      const plan = Effect.fn("TvProfile.plan")(function* (profile: Profile) {
        if (profile.privacy?.promotions === undefined) {
          const device = yield* webOs.identify;
          return planProfile({ profile, device, observation: null });
        }
        const { device, homePromotion } = yield* webOs.observeHomePromotion;
        return planProfile({ profile, device, observation: homePromotion });
      });
      return {
        plan,
        ...(yield* makeRecovery(plan)),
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

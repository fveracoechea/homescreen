import type { Settings } from "./modules/config/main";
import { Access } from "./modules/access/main";
import { Recommendations } from "./modules/recommendations/main";
import { HomeStatus } from "./modules/home-status/main";
import { Actions } from "./modules/actions/main";

export type Bindings = ReturnType<typeof createBindings>;

/** Each listener or in-process caller owns independent credentials and cache generations. */
export function createBindings(settings: Settings) {
  const recommendations = Recommendations.create(settings.recommendations);
  const access = Access.create({
    ...settings.host,
    readPaths: ["/health", "/status/primary", "/recommendations/movies"],
    actionPath: "/actions/synthetic-press",
  });
  return {
    settings,
    access,
    recommendations,
    status: HomeStatus.create(settings.host),
    actions: Actions.create(settings.action),
    replaceCredentials: (input: unknown) => {
      access.replaceCredentials(input);
      recommendations.retire();
    },
  };
}

import type { Settings } from "./modules/config/main";
import { Access } from "./modules/access/main";
import { Recommendations } from "./modules/recommendations/main";

export type Bindings = ReturnType<typeof createBindings>;

/** Each listener or in-process caller owns independent credentials and cache generations. */
export function createBindings(settings: Settings) {
  const recommendations = Recommendations.prepare(settings.recommendations);
  const access = Access.prepare({
    ...settings.host,
    readPaths: ["/health", "/status/primary", "/recommendations/movies"],
    actionPath: "/actions/synthetic-press",
  });
  return {
    settings,
    access,
    recommendations,
  };
}

export function replaceCredentials(bindings: Bindings, input: unknown) {
  Access.replaceCredentials(bindings.access, input);
  Recommendations.retire(bindings.recommendations);
}

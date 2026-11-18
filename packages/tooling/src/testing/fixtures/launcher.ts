import { assertFavorites, assertIsolatedFavorites } from "./launcher.scenarios";
import type { BrowserScenario } from "../scenario";

export const scenarios = [
  {
    name: "launcher-favorites",
    source: "apps/tv/src/modules/launcher/favorites.browser.tsx",
    async setup({ fileUrl, artifacts }) {
      return {
        url: `${fileUrl}?route=%2Ffavorites`,
        run: (view) => assertFavorites(view, artifacts),
        stop() {},
      };
    },
  },
  {
    name: "launcher-isolated",
    source: "apps/tv/src/modules/launcher/favorites.browser.tsx",
    async setup({ fileUrl }) {
      return { url: `${fileUrl}?route=%2Ffavorites`, run: assertIsolatedFavorites, stop() {} };
    },
  },
] satisfies readonly BrowserScenario[];

import { assertFavorites, assertIsolatedFavorites } from "./launcher.scenarios";
import type { BrowserScenario } from "../scenario";

export const scenarios = [
  {
    name: "launcher-favorites",
    source: "src/modules/launcher/favorites.browser.tsx",
    async setup({ fileUrl, artifacts }) {
      return { url: fileUrl, run: (view) => assertFavorites(view, artifacts), stop() {} };
    },
  },
  {
    name: "launcher-isolated",
    source: "src/modules/launcher/favorites.browser.tsx",
    async setup({ fileUrl }) {
      return { url: fileUrl, run: assertIsolatedFavorites, stop() {} };
    },
  },
] satisfies readonly BrowserScenario[];

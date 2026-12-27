import { assertFavorites, assertIsolatedFavorites } from "./launcher.scenarios";
import type { BrowserScenario } from "../scenario";
import { assertInstalledApps } from "./launcher-inventory.scenarios";
import { assertHdmiFavorites } from "./hdmi.scenarios";

export const scenarios = [
  {
    name: "launcher-installed-apps",
    source: "apps/tv/src/modules/launcher/favorites.browser.tsx",
    async setup({ fileUrl }) {
      return {
        url: `${fileUrl}?route=%2Fsettings%2Fcredits`,
        run: assertInstalledApps,
        stop() {},
      };
    },
  },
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
    name: "launcher-hdmi",
    source: "apps/tv/src/modules/launcher/favorites.browser.tsx",
    async setup({ fileUrl, artifacts }) {
      return {
        url: `${fileUrl}?route=%2Ffavorites`,
        run: (view) => assertHdmiFavorites(view, artifacts),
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

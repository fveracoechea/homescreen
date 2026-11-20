import type { BrowserScenario } from "../scenario";
import { assertDetails, assertCollections } from "./movie-details.scenarios";

export const scenarios = [
  ...[
    { name: "movie-details-1920", width: 1920, height: 1080 },
    { name: "movie-details-2560", width: 2560, height: 1440 },
    { name: "movie-details-3840", width: 3840, height: 2160 },
    { name: "movie-details-1280", width: 1280, height: 720 },
    { name: "movie-details-narrow", width: 420, height: 780 },
  ].map((viewport): BrowserScenario => ({
    name: viewport.name,
    source: "apps/tv/src/modules/navigation/navigation.browser.tsx",
    async setup(input) {
      return {
        url: input.fileUrl,
        stop() {},
        run: (view) => assertDetails({ view, artifacts: input.artifacts, ...viewport }),
      };
    },
  })),
  {
    name: "media-collections",
    source: "apps/tv/src/modules/navigation/navigation.browser.tsx",
    async setup(input) {
      return {
        url: input.fileUrl,
        stop() {},
        run: (view) => assertCollections(view, input.artifacts),
      };
    },
  },
] satisfies readonly BrowserScenario[];

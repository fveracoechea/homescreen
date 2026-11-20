import {
  assertNavigation,
  assertLongList,
  assertHistory,
  assertSettingsNavigation,
  assertScrolling,
  assertCarouselSnapping,
} from "./navigation.scenarios";
import type { BrowserScenario } from "../scenario";
import { scenarios as statusScenarios } from "./home-control";

export const scenarios = [
  {
    name: "navigation-carousel-snapping",
    source: "apps/tv/src/modules/navigation/navigation.browser.tsx",
    async setup({ fileUrl, artifacts }) {
      return { url: fileUrl, run: (view) => assertCarouselSnapping(view, artifacts), stop() {} };
    },
  },
  {
    name: "navigation-scrolling",
    source: "apps/tv/src/modules/navigation/navigation.browser.tsx",
    async setup({ fileUrl, artifacts }) {
      return { url: fileUrl, run: (view) => assertScrolling(view, artifacts), stop() {} };
    },
  },
  {
    name: "navigation-desktop",
    source: "apps/tv/src/modules/navigation/navigation.browser.tsx",
    async setup({ fileUrl, artifacts }) {
      return { url: fileUrl, run: (view) => assertNavigation(view, artifacts), stop() {} };
    },
  },
  {
    name: "navigation-long-list",
    source: "apps/tv/src/modules/navigation/navigation.browser.tsx",
    async setup({ fileUrl, artifacts }) {
      return { url: fileUrl, run: (view) => assertLongList(view, artifacts), stop() {} };
    },
  },
  {
    name: "navigation-history",
    source: "apps/tv/src/modules/navigation/navigation.browser.tsx",
    async setup({ fileUrl, artifacts }) {
      return { url: fileUrl, run: (view) => assertHistory(view, artifacts), stop() {} };
    },
  },
  {
    name: "navigation-settings",
    source: "apps/tv/src/modules/home-control/status.browser.tsx",
    async setup(input) {
      const status = statusScenarios[0];
      if (!status) throw new Error("Missing synthetic status fixture");
      const prepared = await status.setup(input);
      return {
        ...prepared,
        run: (view) => assertSettingsNavigation(view, input.artifacts, prepared.fixture),
      };
    },
  },
] satisfies readonly BrowserScenario[];

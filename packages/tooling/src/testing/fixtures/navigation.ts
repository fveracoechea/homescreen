import {
  assertNavigation,
  assertLongList,
  assertHistory,
  assertScrolling,
  assertCarouselSnapping,
} from "./navigation.scenarios";
import type { BrowserScenario } from "../scenario";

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
] satisfies readonly BrowserScenario[];

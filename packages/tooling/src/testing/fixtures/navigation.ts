import {
  assertNavigation,
  assertLongList,
  assertHistory,
  assertScrolling,
  assertCarouselSnapping,
  assertCarouselEdges,
  assertCarouselReturn,
  assertWallpaperRotation,
} from "./navigation.scenarios";
import type { BrowserScenario } from "../scenario";
import { serveMediaFixture } from "../media-server";

export const scenarios = [
  {
    name: "home-wallpaper-rotation",
    source: "apps/tv/src/modules/navigation/navigation.browser.tsx",
    async setup({ fileUrl, artifacts }) {
      return {
        ...serveMediaFixture(fileUrl),
        run: (view) => assertWallpaperRotation(view, artifacts),
      };
    },
  },
  {
    name: "navigation-carousel-return",
    source: "apps/tv/src/modules/navigation/navigation.browser.tsx",
    async setup({ fileUrl, artifacts }) {
      return {
        ...serveMediaFixture(fileUrl),
        run: (view) => assertCarouselReturn(view, artifacts),
      };
    },
  },
  {
    name: "navigation-carousel-edges",
    source: "apps/tv/src/modules/navigation/navigation.browser.tsx",
    async setup({ fileUrl, artifacts }) {
      return {
        ...serveMediaFixture(fileUrl),
        run: (view) => assertCarouselEdges(view, artifacts),
      };
    },
  },
  {
    name: "navigation-carousel-snapping",
    source: "apps/tv/src/modules/navigation/navigation.browser.tsx",
    async setup({ fileUrl, artifacts }) {
      return {
        ...serveMediaFixture(fileUrl),
        run: (view) => assertCarouselSnapping(view, artifacts),
      };
    },
  },
  {
    name: "navigation-scrolling",
    source: "apps/tv/src/modules/navigation/navigation.browser.tsx",
    async setup({ fileUrl, artifacts }) {
      return { ...serveMediaFixture(fileUrl), run: (view) => assertScrolling(view, artifacts) };
    },
  },
  {
    name: "navigation-desktop",
    source: "apps/tv/src/modules/navigation/navigation.browser.tsx",
    async setup({ fileUrl, artifacts }) {
      return { ...serveMediaFixture(fileUrl), run: (view) => assertNavigation(view, artifacts) };
    },
  },
  {
    name: "navigation-long-list",
    source: "apps/tv/src/modules/navigation/navigation.browser.tsx",
    async setup({ fileUrl, artifacts }) {
      return { ...serveMediaFixture(fileUrl), run: (view) => assertLongList(view, artifacts) };
    },
  },
  {
    name: "navigation-history",
    source: "apps/tv/src/modules/navigation/navigation.browser.tsx",
    async setup({ fileUrl, artifacts }) {
      return { ...serveMediaFixture(fileUrl), run: (view) => assertHistory(view, artifacts) };
    },
  },
] satisfies readonly BrowserScenario[];

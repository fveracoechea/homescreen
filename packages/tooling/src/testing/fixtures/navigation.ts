import {
  assertNavigation,
  assertLongList,
  assertHistory,
  assertScrolling,
  assertCarouselSnapping,
  assertCarouselEdges,
  assertCarouselReturn,
  assertDetailPrefetch,
  assertWallpaperLoading,
  assertWallpaperRotation,
} from "./navigation.scenarios";
import type { BrowserScenario } from "../scenario";
import { fixtureWallpaper, serveMediaFixture } from "../media-server";

export const scenarios = [
  {
    name: "detail-prefetch",
    source: "apps/tv/src/testing/navigation.browser.tsx",
    async setup({ fileUrl }) {
      return { ...serveMediaFixture({ fileUrl }), run: assertDetailPrefetch };
    },
  },
  {
    name: "home-wallpaper-loading",
    source: "apps/tv/src/testing/navigation.browser.tsx",
    async setup({ fileUrl, artifacts }) {
      const release = Promise.withResolvers<void>();
      const fixture = serveMediaFixture({
        fileUrl,
        async wallpaper(request) {
          await release.promise;
          return fixtureWallpaper(request);
        },
      });
      return {
        url: fixture.url,
        stop() {
          release.resolve();
          return fixture.stop();
        },
        run: (view) => assertWallpaperLoading(view, release.resolve, artifacts),
      };
    },
  },
  {
    name: "home-wallpaper-rotation",
    source: "apps/tv/src/testing/navigation.browser.tsx",
    async setup({ fileUrl, artifacts }) {
      return {
        ...serveMediaFixture({ fileUrl }),
        run: (view) => assertWallpaperRotation(view, artifacts),
      };
    },
  },
  {
    name: "navigation-carousel-return",
    source: "apps/tv/src/testing/navigation.browser.tsx",
    async setup({ fileUrl, artifacts }) {
      return {
        ...serveMediaFixture({ fileUrl }),
        run: (view) => assertCarouselReturn(view, artifacts),
      };
    },
  },
  {
    name: "navigation-carousel-edges",
    source: "apps/tv/src/testing/navigation.browser.tsx",
    async setup({ fileUrl, artifacts }) {
      return {
        ...serveMediaFixture({ fileUrl }),
        run: (view) => assertCarouselEdges(view, artifacts),
      };
    },
  },
  {
    name: "navigation-carousel-snapping",
    source: "apps/tv/src/testing/navigation.browser.tsx",
    async setup({ fileUrl, artifacts }) {
      return {
        ...serveMediaFixture({ fileUrl }),
        run: (view) => assertCarouselSnapping(view, artifacts),
      };
    },
  },
  {
    name: "navigation-scrolling",
    source: "apps/tv/src/testing/navigation.browser.tsx",
    async setup({ fileUrl, artifacts }) {
      return { ...serveMediaFixture({ fileUrl }), run: (view) => assertScrolling(view, artifacts) };
    },
  },
  {
    name: "navigation-desktop",
    source: "apps/tv/src/testing/navigation.browser.tsx",
    async setup({ fileUrl, artifacts }) {
      return {
        ...serveMediaFixture({ fileUrl }),
        run: (view) => assertNavigation(view, artifacts),
      };
    },
  },
  {
    name: "navigation-long-list",
    source: "apps/tv/src/testing/navigation.browser.tsx",
    async setup({ fileUrl, artifacts }) {
      return { ...serveMediaFixture({ fileUrl }), run: (view) => assertLongList(view, artifacts) };
    },
  },
  {
    name: "navigation-history",
    source: "apps/tv/src/testing/navigation.browser.tsx",
    async setup({ fileUrl, artifacts }) {
      return { ...serveMediaFixture({ fileUrl }), run: (view) => assertHistory(view, artifacts) };
    },
  },
] satisfies readonly BrowserScenario[];

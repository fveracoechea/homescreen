import { discoveryRpcResponse, mediaResponse } from "@homescreen/tv/testing/media-fixtures";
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
  assertDefaultHomeSettings,
  assertNativeSettings,
  assertRemoteHome,
} from "./navigation.scenarios";
import type { BrowserScenario } from "../scenario";
import { serveMediaFixture } from "../media-server";

export const scenarios = [
  {
    name: "default-home-remote",
    source: "apps/tv/src/testing/navigation.browser.tsx",
    async setup({ fileUrl }) {
      return {
        url: fileUrl,
        run: assertRemoteHome,
        stop() {},
      };
    },
  },
  {
    name: "default-home-settings",
    source: "apps/tv/src/testing/navigation.browser.tsx",
    async setup({ fileUrl }) {
      return {
        url: `${fileUrl}?route=%2Fsettings%2Ftv`,
        run: assertDefaultHomeSettings,
        stop() {},
      };
    },
  },
  {
    name: "native-tv-settings",
    source: "apps/tv/src/testing/navigation.browser.tsx",
    async setup({ fileUrl }) {
      return {
        url: `${fileUrl}?route=%2Fsettings%2Ftv`,
        run: assertNativeSettings,
        stop() {},
      };
    },
  },
  {
    name: "detail-prefetch",
    source: "apps/tv/src/testing/navigation.browser.tsx",
    async setup({ fileUrl }) {
      return {
        ...serveMediaFixture({
          fileUrl,
          async respond(request) {
            const message: unknown = await request.clone().json();
            if (
              !message ||
              typeof message !== "object" ||
              !("tag" in message) ||
              message.tag !== "TrendingToday"
            )
              return mediaResponse(request);
            return discoveryRpcResponse(request, {
              source: "live",
              items: [
                {
                  kind: "movie",
                  id: 693134,
                  title: "Dune: Part Two",
                  overview: "",
                  year: "2024",
                  artwork: null,
                  poster: "https://image.tmdb.org/t/p/w500/eff810efaa143f27.jpg",
                  trailer: null,
                },
                {
                  kind: "tv",
                  id: 291507,
                  title: "The Body",
                  overview: "",
                  year: "2026",
                  artwork: null,
                  poster: "https://image.tmdb.org/t/p/w500/96fd9f8cc570df1a.jpg",
                  trailer: null,
                },
              ],
            });
          },
        }),
        run: assertDetailPrefetch,
      };
    },
  },
  {
    name: "home-wallpaper-loading",
    source: "apps/tv/src/testing/navigation.browser.tsx",
    async setup({ fileUrl, artifacts }) {
      const release = Promise.withResolvers<void>();
      const fixture = serveMediaFixture({
        fileUrl,
        beforeWallpaper: () => release.promise,
      });
      return {
        url: fixture.url,
        stop() {
          release.resolve();
          return fixture.stop();
        },
        run: (view) => assertWallpaperLoading({ view, release: release.resolve, artifacts }),
      };
    },
  },
  {
    name: "home-wallpaper-rotation",
    source: "apps/tv/src/testing/navigation.browser.tsx",
    async setup({ fileUrl, artifacts }) {
      return {
        ...serveMediaFixture({ fileUrl }),
        run: (view) => assertWallpaperRotation({ view, artifacts }),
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

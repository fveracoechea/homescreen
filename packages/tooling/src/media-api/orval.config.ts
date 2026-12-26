import { defineConfig } from "orval";
import { transformEffectDocument } from "./operation-model";

export default defineConfig({
  v3: {
    input: {
      target: "packages/tooling/src/media-api/pinned/v3.openapi",
      override: { transformer: transformEffectDocument },
      filters: {
        mode: "include",
        operationIds: [
          "trending-all",
          "trending-movies",
          "discover-movie",
          "discover-tv",
          "search-movie",
          "search-tv",
          "movie-now-playing-list",
          "movie-popular-list",
          "movie-details",
          "movie-credits",
          "movie-videos",
          "movie-watch-providers",
          "movie-release-dates",
          "tv-series-on-the-air-list",
          "tv-series-videos",
          "tv-series-details",
          "tv-series-aggregate-credits",
          "tv-series-watch-providers",
          "tv-series-content-ratings",
        ],
      },
    },
    output: {
      client: "effect",
      mode: "single",
      target: "apps/server/src/modules/tmdb/v3.generated.ts",
      override: {
        header: false,
        effect: {
          version: 4,
          generate: { param: false, query: false, header: false, body: false, response: true },
        },
      },
    },
  },
});

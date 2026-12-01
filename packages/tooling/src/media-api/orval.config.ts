import { defineConfig } from "orval";
import { zodSchemas } from "../openapi/zod-schemas";
import { transformDocument, transformEffectDocument } from "./operation-model";

export default defineConfig({
  v3: {
    input: {
      target: "packages/tooling/src/media-api/pinned/v3.openapi",
      override: { transformer: transformDocument },
    },
    output: zodSchemas("packages/contracts/src/tmdb/v3.generated.ts"),
  },
  v3Effect: {
    input: {
      target: "packages/tooling/src/media-api/pinned/v3.openapi",
      override: { transformer: transformEffectDocument },
      filters: {
        mode: "include",
        operationIds: ["trending-all", "trending-movies", "movie-popular-list"],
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
  v3FilmEffect: {
    input: {
      target: "packages/tooling/src/media-api/pinned/v3.openapi",
      override: { transformer: transformEffectDocument },
      filters: {
        mode: "include",
        operationIds: [
          "movie-details",
          "movie-credits",
          "movie-videos",
          "movie-watch-providers",
          "movie-release-dates",
        ],
      },
    },
    output: {
      client: "effect",
      mode: "single",
      target: "apps/server/src/modules/tmdb/film.generated.ts",
      override: {
        header: false,
        effect: {
          version: 4,
          generate: { param: false, query: false, header: false, body: false, response: true },
        },
      },
    },
  },
  v4: {
    input: {
      target: "packages/tooling/src/media-api/pinned/v4.openapi",
      override: { transformer: transformDocument },
    },
    output: zodSchemas("packages/contracts/src/tmdb/v4.generated.ts"),
  },
});

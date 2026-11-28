import { defineConfig } from "orval";
import { zodSchemas } from "../openapi/zod-schemas";
import { transformDocument } from "./operation-model";

export default defineConfig({
  v3: {
    input: {
      target: "packages/tooling/src/media-api/pinned/v3.openapi",
      override: { transformer: transformDocument },
    },
    output: zodSchemas("packages/contracts/src/tmdb/v3.generated.ts"),
  },
  v4: {
    input: {
      target: "packages/tooling/src/media-api/pinned/v4.openapi",
      override: { transformer: transformDocument },
    },
    output: zodSchemas("packages/contracts/src/tmdb/v4.generated.ts"),
  },
});

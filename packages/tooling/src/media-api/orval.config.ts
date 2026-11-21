import { defineConfig } from "orval";
import { transformDocument } from "./operation-model";

function zodSchemas(target: string) {
  return {
    client: "zod",
    mode: "single",
    target,
    fileExtension: ".ts",
    override: {
      header: false,
      zod: {
        version: 4,
        generateReusableSchemas: true,
        strict: { param: true, query: true, header: false, body: true, response: false },
        generate: { param: true, query: true, header: true, body: true, response: true },
      },
    },
  } as const;
}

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

import { defineConfig } from "orval";
import { transformDocument } from "./operation-model";

function effectSchemas(target: string) {
  return {
    client: "effect",
    mode: "single",
    target,
    override: {
      header: false,
      effect: {
        version: 4,
        generate: { param: false, query: false, header: false, body: false, response: true },
      },
    },
  } as const;
}

export default defineConfig({
  forecast: {
    input: {
      target: "packages/tooling/src/weather-api/pinned/forecast.openapi",
      override: { transformer: transformDocument },
    },
    output: effectSchemas("apps/server/src/modules/open-meteo/forecast.generated.ts"),
  },
  geocoding: {
    input: {
      target: "packages/tooling/src/weather-api/pinned/geocoding.openapi",
      filters: { mode: "include", operationIds: ["searchLocations"] },
      override: { transformer: transformDocument },
    },
    output: effectSchemas("apps/server/src/modules/open-meteo/geocoding.generated.ts"),
  },
});

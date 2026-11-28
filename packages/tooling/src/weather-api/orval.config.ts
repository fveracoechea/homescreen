import { defineConfig } from "orval";
import { zodSchemas } from "../openapi/zod-schemas";

export default defineConfig({
  forecast: {
    input: "packages/tooling/src/weather-api/pinned/forecast.openapi",
    output: zodSchemas("packages/contracts/src/open-meteo/forecast.generated.ts"),
  },
  geocoding: {
    input: "packages/tooling/src/weather-api/pinned/geocoding.openapi",
    output: zodSchemas("packages/contracts/src/open-meteo/geocoding.generated.ts", false),
  },
});

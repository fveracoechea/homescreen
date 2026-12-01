// Vite needs absolute filesystem paths; Bun has no path resolver.
import { resolve } from "node:path";
import { tanstackRouter } from "@tanstack/router-plugin/vite";
import tailwindcss from "tailwindcss";
import type { InlineConfig } from "vite";

export const tvRoot = resolve(import.meta.dir, "../../../../apps/tv");

export const tvEntry = "/src/entry.ts";

export function tvConfig(mode: "development" | "production", apiOrigin = ""): InlineConfig {
  return {
    configFile: false,
    envDir: false,
    root: tvRoot,
    base: "./",
    mode,
    plugins: [
      tanstackRouter({
        target: "react",
        autoCodeSplitting: false,
        semicolons: true,
        quoteStyle: "double",
      }),
    ],
    define: {
      "process.env.NODE_ENV": '"production"',
      __HOMESCREEN_MODE__: JSON.stringify(mode),
      __HOMESCREEN_API_URL__: JSON.stringify(apiOrigin),
    },
    oxc: { jsx: { runtime: "automatic", importSource: "react" } },
    css: { postcss: { plugins: [tailwindcss({ content: [`${tvRoot}/src/**/*.{ts,tsx}`] })] } },
  };
}

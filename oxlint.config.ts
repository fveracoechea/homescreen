import { oxlintConfig } from "@fveracoechea/operator/oxlint";
import projectConfig from "./.oxlintrc.json";

export default {
  ...projectConfig,
  jsPlugins: [...oxlintConfig.jsPlugins, ...projectConfig.jsPlugins],
  ignorePatterns: [
    ...projectConfig.ignorePatterns,
    ".agents/**",
    ".claude/**",
    "**/*.generated.ts",
  ],
  settings: {
    ...projectConfig.settings,
    operator: {
      applicationRoots: ["apps/cli/src", "apps/server/src", "apps/tv/src"],
      moduleRoots: ["apps/cli/src/modules", "apps/server/src/modules", "apps/tv/src/modules"],
      callerRoots: ["apps/cli/src/commands"],
      routesRoot: "apps/tv/src/routes",
      libraryRoots: [
        "apps/cli/src/lib",
        "apps/server/src/lib",
        "apps/tv/src/lib",
        "apps/tv/src/components",
        "apps/tv/src/design-tokens",
      ],
      toolingRoots: [
        "packages/tooling/src",
        "apps/server/src/benchmarks",
        "apps/tv/src/testing",
        "apps/tv/src/development",
      ],
      allowedFiles: [
        "apps/cli/src/command.ts",
        "apps/cli/src/inspection.ts",
        "apps/cli/src/main.ts",
        "apps/server/src/main.ts",
        "apps/server/src/media-http.test-helper.ts",
        "apps/tv/src/App.tsx",
        "apps/tv/src/bootstrap.tsx",
        "apps/tv/src/entry.ts",
        "apps/tv/src/env.ts",
        "apps/tv/src/main.tsx",
        "apps/tv/src/router.ts",
        "apps/tv/src/routeTree.gen.ts",
        "apps/tv/src/runtime.ts",
      ],
      capabilities: [
        "hdmi-discovery",
        "media-api",
        "media-rpc",
        "navigation",
        "open-meteo",
        "performance",
        "provider",
        "ssh",
        "tmdb",
        "tv-host",
        "web-os",
      ],
      aliases: {},
    },
  },
  overrides: [
    ...projectConfig.overrides,
    {
      files: ["apps/server/src/modules/media-rpc/routes.ts"],
      rules: { "operator/provide-at-entry": "off" },
    },
    {
      files: [
        "apps/tv/src/modules/default-home/ui/main.tsx",
        "apps/tv/src/modules/discovery/ui/live-rail.tsx",
        "apps/tv/src/modules/inputs/ui/main.tsx",
        "apps/tv/src/modules/launcher/ui/checks.tsx",
        "apps/tv/src/modules/launcher/ui/custom-editor.tsx",
        "apps/tv/src/modules/movie/ui/film.tsx",
        "apps/tv/src/modules/tv-show/ui/show.tsx",
        "apps/tv/src/modules/weather/ui/outlook.tsx",
      ],
      rules: { "operator/suspending-query": "off" },
    },
    {
      files: [
        "apps/tv/src/components/portrait-card/portrait-card.tsx",
        "apps/tv/src/modules/tv-show/ui/seasons.tsx",
      ],
      rules: { "operator/jsdoc-only": "off" },
    },
  ],
  rules: {
    ...oxlintConfig.rules,
    ...projectConfig.rules,
    "operator/no-time-zone": [
      "error",
      {
        allowFiles: [
          "apps/tv/src/lib/format.ts",
          "apps/tv/src/modules/tv-show/ui/seasons.tsx",
          "apps/tv/src/modules/weather/ui/hourly.tsx",
        ],
      },
    ],
    "operator/env-through-schema": [
      "error",
      {
        allowFiles: [
          "apps/tv/src/env.ts",
          "apps/tv/src/lib/format.test.ts",
          "packages/tooling/src/build/build.ts",
          "packages/tooling/src/build/dev.ts",
          "packages/tooling/src/command.ts",
          "packages/tooling/src/runtime.ts",
          "packages/tooling/src/testing/browser-case.ts",
          "packages/tooling/src/testing/browser-session.ts",
          "packages/tooling/src/testing/browser.ts",
          "packages/tooling/src/testing/process.ts",
        ],
      },
    ],
  },
};

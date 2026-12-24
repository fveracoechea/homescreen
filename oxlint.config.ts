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
      applicationRoots: ["apps/server/src", "apps/tv/src"],
      moduleRoots: ["apps/server/src/modules", "apps/tv/src/modules"],
      routesRoot: "apps/tv/src/routes",
      libraryRoots: ["apps/tv/src/lib"],
      toolingRoots: ["packages/tooling/src"],
      aliases: {},
    },
  },
  rules: { ...oxlintConfig.rules, ...projectConfig.rules },
};

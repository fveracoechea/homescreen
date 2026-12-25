import { oxfmtConfig } from "@fveracoechea/operator/oxfmt";

export default {
  ...oxfmtConfig,
  arrowParens: "always",
  bracketSpacing: true,
  ignorePatterns: [...(oxfmtConfig.ignorePatterns ?? []), "**/*.generated.ts"],
  overrides: [
    ...(oxfmtConfig.overrides ?? []),
    { files: ["**/*.generated.ts"], options: { jsdoc: false } },
  ],
  printWidth: 100,
  semi: true,
  singleQuote: false,
  sortImports: false,
  sortPackageJson: true,
  trailingComma: "all",
};

import { oxfmtConfig } from "@fveracoechea/operator/oxfmt";

export default {
  ...oxfmtConfig,
  arrowParens: "always",
  bracketSpacing: true,
  ignorePatterns: [...(oxfmtConfig.ignorePatterns ?? []), "**/*.generated.ts"],
  printWidth: 100,
  semi: true,
  singleQuote: false,
  sortImports: false,
  sortPackageJson: true,
  trailingComma: "all",
};

import { ESLint } from "eslint";
import query from "@tanstack/eslint-plugin-query";
import hooks from "eslint-plugin-react-hooks";
import tseslint from "typescript-eslint";
import { stableClient, nativeImports } from "./stable-client";

const eslint = new ESLint({
  overrideConfigFile: true,
  overrideConfig: [
    {
      files: ["**/*.{ts,tsx}"],
      ignores: ["**/node_modules/**", "**/fixtures/**", "dist/**", "coverage/**"],
      languageOptions: {
        parser: tseslint.parser,
        parserOptions: {
          project: [
            "tsconfig.tools.json",
            "tsconfig.browser.json",
            "tsconfig.companion.json",
            "tsconfig.tv.json",
            "tsconfig.tests.json",
          ],
          tsconfigRootDir: process.cwd(),
        },
      },
      linterOptions: { reportUnusedDisableDirectives: "error" },
      plugins: {
        // @ts-expect-error Upstream readonly metadata conflicts with ESLint 10 types; CLI probes verify the runtime adapter.
        "@tanstack/query": query,
        // @ts-expect-error Upstream legacy configs differ from ESLint 10 types; only hook order runs here.
        "react-hooks": hooks,
        homescreen: { rules: { "stable-client": stableClient, "native-imports": nativeImports } },
      },
      settings: { jest: { version: "29" } },
      rules: {
        "react-hooks/rules-of-hooks": "error",
        "@tanstack/query/no-void-query-fn": "error",
        "homescreen/stable-client": "error",
        "homescreen/native-imports": "error",
      },
    },
  ],
});

const results = await eslint.lintFiles(
  process.argv.slice(2).length ? process.argv.slice(2) : ["**/*.{ts,tsx}"],
);
console.log(await (await eslint.loadFormatter("stylish")).format(results));
if (results.some((result) => result.errorCount + result.warningCount > 0)) process.exit(1);

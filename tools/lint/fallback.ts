import { ESLint } from "eslint";
import query from "@tanstack/eslint-plugin-query";
import hooks from "eslint-plugin-react-hooks";
import tseslint from "typescript-eslint";
import { stableClient, nativeImports } from "./stable-client";
import { componentProps, classLength, objectInterface } from "./component-style";

const eslint = new ESLint({
  overrideConfigFile: true,
  overrideConfig: [
    {
      ignores: [
        "**/node_modules/**",
        "**/fixtures/**/*",
        "!tools/testing/fixtures/*.ts",
        "!tools/testing/fixtures/*.tsx",
        "tools/testing/fixtures/*.data.ts",
        "tools/testing/fixtures/*.data.tsx",
        "dist/**",
        "coverage/**",
      ],
    },
    {
      files: ["**/*.{ts,tsx}"],
      languageOptions: {
        parser: tseslint.parser,
        parserOptions: { tsconfigRootDir: process.cwd() },
      },
      linterOptions: { reportUnusedDisableDirectives: "error" },
      plugins: {
        // @ts-expect-error Upstream readonly metadata conflicts with ESLint 10 types; CLI probes verify the runtime adapter.
        "@tanstack/query": query,
        // @ts-expect-error Upstream legacy configs differ from ESLint 10 types; only hook order runs here.
        "react-hooks": hooks,
        homescreen: {
          rules: {
            "stable-client": stableClient,
            "native-imports": nativeImports,
            "component-props": componentProps,
            "class-length": classLength,
            "object-interface": objectInterface,
          },
        },
      },
      settings: { jest: { version: "29" } },
      rules: {
        "react-hooks/rules-of-hooks": "error",
        "@tanstack/query/no-void-query-fn": "error",
        "homescreen/stable-client": "error",
        "homescreen/native-imports": "error",
        "homescreen/component-props": "error",
        "homescreen/class-length": "error",
        "homescreen/object-interface": "error",
      },
    },
    ...[
      { files: ["tools/**/*.{ts,tsx}"], ignores: [], project: "tsconfig.tools.json" },
      {
        files: ["tools/testing/fixtures/*.{ts,tsx}"],
        ignores: [],
        project: "tsconfig.browser-fixtures.json",
      },
      {
        files: ["src/**/*.{ts,tsx}"],
        ignores: ["**/*.test.{ts,tsx}"],
        project: "tsconfig.browser.json",
      },
      {
        files: ["app-server/**/*.ts"],
        ignores: ["**/*.test.ts"],
        project: "tsconfig.app-server.json",
      },
      {
        files: ["native/**/*.ts"],
        ignores: ["**/*.test.ts"],
        project: "tsconfig.tv.json",
      },
      {
        files: ["{src,app-server,native}/**/*.test.{ts,tsx}"],
        ignores: [],
        project: "tsconfig.tests.json",
      },
    ].map(({ files, ignores, project }) => ({
      files,
      ignores,
      languageOptions: { parserOptions: { project } },
    })),
  ],
});

const results = await eslint.lintFiles(
  process.argv.slice(2).length ? process.argv.slice(2) : ["**/*.{ts,tsx}"],
);
console.log(await (await eslint.loadFormatter("stylish")).format(results));
if (results.some((result) => result.errorCount + result.warningCount > 0)) process.exit(1);

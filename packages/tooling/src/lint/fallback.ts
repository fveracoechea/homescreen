import { ESLint } from "eslint";
import query from "@tanstack/eslint-plugin-query";
import hooks from "eslint-plugin-react-hooks";
import tseslint from "typescript-eslint";
import { stableClient, nativeImports } from "./stable-client";
import { componentProps, classLength, objectInterface } from "./component-style";
import { lucideIcons } from "./lucide-icons";

const eslint = new ESLint({
  overrideConfigFile: true,
  overrideConfig: [
    {
      ignores: [
        "**/node_modules/**",
        "**/fixtures/**/*",
        "!packages/tooling/src/testing/fixtures/*.ts",
        "!packages/tooling/src/testing/fixtures/*.tsx",
        "packages/tooling/src/testing/fixtures/*.data.ts",
        "packages/tooling/src/testing/fixtures/*.data.tsx",
        "**/dist/**",
        "apps/server/.types/**",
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
            "lucide-icons": lucideIcons,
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
        "homescreen/lucide-icons": "error",
      },
    },
    ...[
      {
        files: ["packages/tooling/src/**/*.{ts,tsx}"],
        ignores: [],
        project: "packages/tooling/tsconfig.json",
      },
      {
        files: ["packages/tooling/src/testing/fixtures/*.{ts,tsx}"],
        ignores: [],
        project: "packages/tooling/tsconfig.browser-fixtures.json",
      },
      {
        files: ["apps/tv/src/**/*.{ts,tsx}"],
        ignores: ["**/*.test.{ts,tsx}"],
        project: "apps/tv/tsconfig.json",
      },
      {
        files: ["apps/server/**/*.ts"],
        ignores: [],
        project: "apps/server/tsconfig.json",
      },
      {
        files: ["native/**/*.ts"],
        ignores: ["**/*.test.ts"],
        project: "tsconfig.tv.json",
      },
      {
        files: ["apps/tv/src/**/*.test.{ts,tsx}"],
        ignores: [],
        project: "apps/tv/tsconfig.tests.json",
      },
      {
        files: ["packages/contracts/src/**/*.ts"],
        ignores: [],
        project: "packages/contracts/tsconfig.json",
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

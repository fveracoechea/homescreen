import { expect, test } from "bun:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import config from "../../../../.oxlintrc.json";

const root = Bun.fileURLToPath(new URL("../../../../", import.meta.url));
const oxlint = Bun.fileURLToPath(
  new URL("./bin/oxlint", import.meta.resolve("oxlint/package.json")),
);
const fixtureConfig = JSON.stringify({
  ...config,
  jsPlugins: config.jsPlugins.map((plugin) => ({
    ...plugin,
    specifier: resolve(root, plugin.specifier),
  })),
});

async function lint(file: string, source: string, files: Record<string, string> = {}) {
  const cwd = mkdtempSync(join(tmpdir(), "homescreen-import-boundaries-"));
  try {
    await Promise.all(
      Object.entries({ ...files, [file]: source, ".oxlintrc.json": fixtureConfig }).map(
        ([path, text]) => Bun.write(join(cwd, path), text),
      ),
    );
    const result = Bun.spawnSync(
      [process.execPath, oxlint, "--threads=1", "-A", "all", "--format=agent", file],
      { cwd, stderr: "pipe" },
    );
    return {
      exitCode: result.exitCode,
      output: result.stdout.toString() + result.stderr.toString(),
    };
  } finally {
    rmSync(cwd, { recursive: true });
  }
}

test("rejects a type import from a sibling module's private file", async () => {
  const result = await lint(
    "apps/tv/src/modules/discovery/ui/rail.ts",
    'import type { Private } from "../../media-api/errors.ts";\nexport type Result = Private;',
  );

  expect(result.output).toContain("Use the media-api module's main.ts or schemas.ts entry");
  expect(result.exitCode).toBe(1);
});

test.each([
  ["apps/cli/src/main.ts", "../../tv/src/main.tsx", "Keep the CLI runtime isolated"],
  ["apps/cli/src/main.ts", "../../server/src/main.ts", "Keep the CLI runtime isolated"],
  ["apps/server/src/main.ts", "../../cli/src/main.ts", "Keep the CLI runtime isolated"],
  ["apps/tv/src/main.tsx", "../../cli/src/main.ts", "The TV cannot depend on apps/cli/"],
])("rejects an isolated runtime import from %s to %s", async (file, target, message) => {
  const result = await lint(file, `export { secret } from '${target}';`);
  expect(result.exitCode).toBe(1);
  expect(result.output).toContain(message);
});

test("allows CLI imports from the public contracts workspace", async () => {
  const result = await lint(
    "apps/cli/src/main.ts",
    'export type { Contract } from "../../../packages/contracts/src/media/main.ts";',
  );
  expect(result.exitCode).toBe(0);
});

test("rejects a private re-export through a TypeScript path alias", async () => {
  const result = await lint(
    "apps/server/src/modules/media-catalog/main.ts",
    'export type { Private as Hidden } from "#tmdb/errors";\n\nexport const Catalog = {};',
    {
      "apps/server/tsconfig.json": JSON.stringify({
        compilerOptions: { paths: { "#tmdb/*": ["./src/modules/tmdb/*"] } },
      }),
      "apps/server/src/modules/tmdb/errors.ts": "export type Private = string;",
    },
  );

  expect(result.output).toContain("Use the tmdb module's main.ts or schemas.ts entry");
  expect(result.exitCode).toBe(1);
});

test("rejects app, tooling and generated-schema dependencies from contracts", async () => {
  const result = await lint(
    "packages/contracts/src/media/main.ts",
    [
      'import type { App } from "../../../../apps/server/src/main.ts";',
      'import type { Tool } from "../../../tooling/src/command.ts";',
      'type Upstream = import("../tmdb/v3.generated").Film;',
      "export type Contract = [App, Tool, Upstream];",
    ].join("\n"),
  );

  expect(result.output).toContain("Wire contracts cannot depend on apps/server/src/main.ts.");
  expect(result.output).toContain(
    "Wire contracts cannot depend on packages/tooling/src/command.ts.",
  );
  expect(result.output).toContain(
    "Wire contracts cannot depend on packages/contracts/src/tmdb/v3.generated.",
  );
  expect(result.exitCode).toBe(1);
});

test("rejects relative host runtime and upstream contract imports on the TV", async () => {
  const result = await lint(
    "apps/tv/src/entry.ts",
    [
      'import type { MediaApp } from "../../server/src/main";',
      'export type { Film } from "../../../packages/contracts/src/tmdb/v3.generated";',
      "",
      "export type Server = MediaApp;",
    ].join("\n"),
  );

  expect(result.output).toContain("The TV cannot depend on apps/server/src/main.");
  expect(result.output).toContain("The TV cannot depend on upstream-only schemas.");
  expect(result.exitCode).toBe(1);
});

test.each(["main.ts", "main.test.ts"])("rejects host package names from %s", async (file) => {
  const result = await lint(
    `packages/contracts/src/media/${file}`,
    [
      'import type { MediaApp } from "@homescreen/server/rpc";',
      'import type { ReadStream } from "node:fs";',
      'import type { Database } from "bun:sqlite";',
      'export type { BunRuntime } from "@effect/platform-bun";',
      "",
      "export type Runtime = [MediaApp, ReadStream, Database];",
    ].join("\n"),
  );

  expect(result.output).toContain("import(no-nodejs-modules)");
  for (const source of ["@homescreen/server/rpc", "bun:sqlite", "@effect/platform-bun"]) {
    expect(result.output).toContain(`'${source}' import is restricted`);
  }
  expect(result.exitCode).toBe(1);
});

test("rejects re-exporting bun:test from production wire contracts", async () => {
  const result = await lint(
    "packages/contracts/src/media/main.ts",
    'export { expect } from "bun:test";\n\nexport const Contract = {};',
  );

  expect(result.output).toContain("'bun:test' import is restricted");
  expect(result.exitCode).toBe(1);
});

test("rejects using bun:test in an inline type from production wire contracts", async () => {
  const result = await lint(
    "packages/contracts/src/media/main.ts",
    'export type Matcher = import("bun:test").Expect;',
  );

  expect(result.output).toContain("Do not import host types from bun:test.");
  expect(result.exitCode).toBe(1);
});

test("allows bun:test imports and inline types in contract tests", async () => {
  const result = await lint(
    "packages/contracts/src/media/main.test.ts",
    [
      'import { expect } from "bun:test";',
      'export type Matcher = import("bun:test").Expect;',
      "",
      "export const matcher = expect;",
    ].join("\n"),
  );

  expect(result).toEqual({ exitCode: 0, output: "" });
});

test("rejects unresolved server subpaths from the TV", async () => {
  const result = await lint(
    "apps/tv/src/entry.ts",
    [
      'import type { Server } from "@homescreen/server/main";',
      'import type { Internal } from "@homescreen/server/rpc/internal";',
      "export type Leaks = [Server, Internal];",
    ].join("\n"),
  );

  expect(result.output).toContain("'@homescreen/server/main' import is restricted");
  expect(result.output).toContain("'@homescreen/server/rpc/internal' import is restricted");
  expect(result.exitCode).toBe(1);
});

test("rejects a type import from the retired server RPC entry", async () => {
  const result = await lint(
    "apps/tv/src/rpc.ts",
    'export type { MediaAppType } from "@homescreen/server/rpc";',
  );

  expect(result.output).toContain("Use shared wire contracts, not the server runtime.");
  expect(result.exitCode).toBe(1);
});

test.each([
  ["apps/tv/src/entry.ts", "hono/client"],
  ["apps/tv/src/entry.ts", "@tanstack/preact-query"],
  ["apps/server/src/main.ts", "@better-fetch/fetch"],
  ["apps/server/src/main.ts", "@t3-oss/env-core"],
  ["apps/server/src/main.ts", "effect/reactivity"],
  ["packages/contracts/src/media/main.ts", "zod"],
  ["packages/contracts/src/media/main.test.ts", "zod"],
])("rejects retired imports in %s: %s", async (file, source) => {
  const result = await lint(file, `export { value } from "${source}";`);
  expect(result.output).toContain(`'${source}' import is restricted`);
  expect(result.exitCode).toBe(1);
});

test("rejects host types in a TypeScript import type expression", async () => {
  const result = await lint(
    "packages/contracts/src/media/main.ts",
    'export type Runtime = import("@effect/platform-bun").BunRuntime;',
  );

  expect(result.output).toContain("@effect/platform-bun");
  expect(result.exitCode).toBe(1);
});

test("rejects a private contract reached through a package-like path alias", async () => {
  const result = await lint(
    "apps/tv/src/entry.ts",
    'import type { Private } from "@homescreen/contracts/media/internal";\nexport type Leak = Private;',
    {
      "apps/tv/tsconfig.json": JSON.stringify({
        compilerOptions: {
          paths: { "@homescreen/contracts/*": ["../../packages/contracts/src/*"] },
        },
      }),
      "packages/contracts/src/media/internal.ts": "export type Private = string;",
    },
  );

  expect(result.output).toContain("Use a public @homescreen/contracts export");
  expect(result.exitCode).toBe(1);
});

test("rejects a literal dynamic import of a sibling's private implementation", async () => {
  const result = await lint(
    "apps/server/src/modules/media-catalog/main.ts",
    'export const load = () => import("../tmdb/http");',
  );

  expect(result.output).toContain("Use the tmdb module's main.ts or schemas.ts entry");
  expect(result.exitCode).toBe(1);
});

test("allows a module's own private files and both legacy sibling entry files", async () => {
  const result = await lint(
    "apps/tv/src/modules/discovery/ui/rail.ts",
    [
      'import type { Rail } from "../rail.ts";',
      'import type { Launcher } from "../../launcher/main.ts";',
      'import type { Favorite } from "../../launcher/schemas";',
      "export type Result = [Rail, Launcher, Favorite];",
    ].join("\n"),
  );

  expect(result).toEqual({ exitCode: 0, output: "" });
});

test("allows the TV to import a published wire contract", async () => {
  const result = await lint(
    "apps/tv/src/entry.ts",
    'import { MediaRpcs } from "@homescreen/contracts/media";\n\nexport const Contract = MediaRpcs;',
    {
      "package.json": JSON.stringify({
        name: "@homescreen/contracts",
        exports: { "./media": "./packages/contracts/src/media/main.ts" },
      }),
      "packages/contracts/src/media/main.ts": "export const MediaRpcs = {};",
    },
  );

  expect(result).toEqual({ exitCode: 0, output: "" });
});

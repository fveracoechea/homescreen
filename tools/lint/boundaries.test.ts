import { test, expect } from "bun:test";
import { boundaries } from "./boundaries";
// Bun has no temporary-directory or recursive-removal API.
import { mkdir, mkdtemp, rm } from "node:fs/promises";

await mkdir("/tmp/opencode", { recursive: true });

test("generated TV schemas prove Zod root bindings and local declarations before composition", () => {
  const file = "src/modules/media-api/generated/tv-probe.generated.ts";
  const valid =
    'import * as Wire from "zod"; export const Body=Wire.strictObject({date:Wire.iso.date().optional()}); export const Header=Wire.object({}); export const operation={input:Body.optional(),headers:Header.loose()};';
  expect(boundaries.check(new Map([[file, valid]]))).toEqual([]);
  for (const invalid of [
    valid.replace(
      'import * as Wire from "zod";',
      "const Wire={iso:{date:1},strictObject:1,object:1};",
    ),
    valid.replace('import * as Wire from "zod";', 'import {string as Wire} from "zod";'),
    valid.replace("Wire.iso.date()", "Wire.string.date()"),
    valid.replace("Wire.iso.date()", "Wire.iso.time()"),
    valid.replace("Body.optional()", "Body.shape.optional()"),
    valid.replace("Body.optional()", "Body.transform(value=>value)"),
    valid + " const Wire={};",
    valid + " const {Wire}={Wire:1};",
    'import {z} from "zod"; export const Body=fetch("https://example.invalid");export const operation={input:Body.optional()};',
    'import {z} from "zod"; export const Body=z.custom(()=>true);export const operation={input:Body.optional()};',
  ])
    expect(boundaries.check(new Map([[file, invalid]])).join()).toContain("pure generated");
});

test("only the named public compat external-store hook is authorized", () => {
  for (const statement of [
    'import {useSyncExternalStore} from "preact/compat";',
    'import {useSyncExternalStore as useStore} from "preact/compat";',
  ])
    expect(boundaries.check(new Map([["src/store.ts", statement]]))).toEqual([]);
  for (const statement of [
    'import {render} from "preact/compat";',
    'import {useSyncExternalStore, useState} from "preact/compat";',
    'import Compat from "preact/compat";',
    'import Compat, {useSyncExternalStore} from "preact/compat";',
    'import * as Compat from "preact/compat";',
    'import "preact/compat";',
    'import {} from "preact/compat";',
    'export {useSyncExternalStore} from "preact/compat";',
    'const Compat = await import("preact/compat");',
    'const Compat = require("preact/compat");',
    'import {useSyncExternalStore} from "preact/compat/src/render";',
  ])
    expect(boundaries.check(new Map([["src/store.ts", statement]])).join()).toContain(
      "mixed renderer",
    );
});

test("the boundary entry includes runtime browser fixtures and excludes historical data", async () => {
  const directory = await mkdtemp("/tmp/opencode/boundaries-unit-");
  try {
    await Bun.write(`${directory}/tools/lint/fixtures/historical.ts`, 'import "react";');
    await Bun.write(`${directory}/tools/testing/fixtures/invalid.data.ts`, 'import "react";');
    for (const [body, exit] of [
      ["export const value=1;", 0],
      ['import "react";', 1],
    ] as const) {
      await Bun.write(`${directory}/tools/testing/fixtures/valid.ts`, body);
      const child = Bun.spawnSync([process.execPath, `${import.meta.dir}/boundaries.ts`], {
        cwd: directory,
        env: process.env,
        stdout: "pipe",
        stderr: "pipe",
        timeout: 1000,
      });
      expect(child.exitCode, child.stdout.toString() + child.stderr.toString()).toBe(exit);
      if (exit) expect(child.stderr.toString()).toContain("mixed renderer");
    }
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

test("private relative files, public entries, direct primitives and lib imports pass", () => {
  const files = new Map([
    [
      "src/modules/launcher/main.ts",
      'import { value } from "./private"; export const Launcher = { value };',
    ],
    [
      "src/modules/launcher/private.ts",
      'import { button } from "../../components/button"; import { value } from "../../lib/value"; export { button, value };',
    ],
    ["src/components/button.ts", "export const button = 1;"],
    ["src/lib/value.ts", "export const value = 1;"],
    ["src/App.ts", 'import { Launcher } from "./modules/launcher/main"; console.log(Launcher);'],
  ]);
  expect(boundaries.check(files)).toEqual([]);
});

test("primitives cannot reach policy or runtimes through lib, re-exports or dynamic imports", () => {
  for (const forbidden of [
    "@tanstack/preact-query",
    "webos-service",
    "../../app-server/secret",
    "../modules/launcher/main",
  ]) {
    const files = new Map([
      ["src/components/button.ts", 'import "../lib/bridge";'],
      ["src/lib/bridge.ts", `export * from "${forbidden}";`],
    ]);
    expect(boundaries.check(files).join("\n")).toContain("primitive dependency");
  }
});

test("private entry and cross-runtime imports fail, pure public schemas pass", () => {
  expect(
    boundaries.check(new Map([["src/App.ts", 'import "./modules/launcher/private";']])).join(),
  ).toContain("private module");
  expect(
    boundaries.check(new Map([["src/App.ts", 'import "../tools/runtime";']])).join(),
  ).toContain("runtime boundary");
  expect(boundaries.check(new Map([["native/controller.ts", 'import "bun";']])).join()).toContain(
    "runtime boundary",
  );
  expect(
    boundaries.check(
      new Map([
        ["src/App.ts", 'import "../app-server/src/catalog/schemas";'],
        [
          "app-server/src/catalog/schemas.ts",
          'import { z } from "zod"; export const schema = z.string();',
        ],
      ]),
    ),
  ).toEqual([]);
});

test("public modules expose their named interface object, not extra values", () => {
  expect(
    boundaries.check(
      new Map([
        ["src/modules/launcher/main.ts", "export const Launcher = {}; export type Id = string;"],
      ]),
    ),
  ).toEqual([]);
  expect(
    boundaries
      .check(
        new Map([
          [
            "src/modules/launcher/main.ts",
            "export const Launcher = {}; export const privateStep = 1;",
          ],
        ]),
      )
      .join(),
  ).toContain("interface object");
});

test("Bun imports are test-only and production cannot import test files", () => {
  expect(
    boundaries.check(
      new Map([
        ["src/components/button.test.tsx", 'import {test} from "bun:test"; test("ok", () => {});'],
      ]),
    ),
  ).toEqual([]);
  expect(
    boundaries
      .check(
        new Map([
          ["src/components/button.tsx", 'import "./button.test";'],
          ["src/components/button.test.ts", "export const testOnly = 1;"],
        ]),
      )
      .join(),
  ).toContain("runtime boundary");
});

test("public interface objects can use satisfies without a type assertion", () => {
  expect(
    boundaries.check(
      new Map([
        [
          "src/modules/launcher/main.ts",
          "export const Launcher = {} satisfies Record<string, never>;",
        ],
      ]),
    ),
  ).toEqual([]);
});

test("public entries reject additional local, named and star value exports", () => {
  for (const extra of [
    "const secret = 1; export { secret };",
    'export { secret } from "./private";',
    'export * from "./private";',
    'export * as secret from "./private";',
    "export default {};",
  ]) {
    expect(
      boundaries
        .check(new Map([["src/modules/launcher/main.ts", `export const Launcher = {}; ${extra}`]]))
        .join(),
    ).toContain("interface object");
  }
});

test("public entries allow explicit type-only exports", () => {
  for (const extra of [
    "type Id = string; export type { Id };",
    "type Id = string; export { type Id };",
    'export type * from "./private";',
  ]) {
    expect(
      boundaries.check(
        new Map([["src/modules/launcher/main.ts", `export const Launcher = {}; ${extra}`]]),
      ),
    ).toEqual([]);
  }
});

test("browser imports reject bare and prefixed Node builtins, not browser packages", () => {
  for (const module of [
    "fs",
    "fs/promises",
    "node:fs",
    "path",
    "assert/strict",
    "bun",
    "bun:sqlite",
  ]) {
    expect(boundaries.check(new Map([["src/App.ts", `import "${module}";`]])).join()).toContain(
      "runtime boundary",
    );
  }
  expect(boundaries.check(new Map([["src/App.ts", 'import "preact";']]))).toEqual([]);
});

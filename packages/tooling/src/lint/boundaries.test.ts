import { test, expect } from "bun:test";
import { boundaries } from "./boundaries";
import { WorkspaceFixture } from "../testing/workspace";
// Bun has no temporary-directory or recursive-removal API.
import { mkdir, mkdtemp, rm } from "node:fs/promises";

await mkdir("/tmp/opencode", { recursive: true });

test("the command follows real exported contract package links and rejects hidden runtime imports", async () => {
  const directory = await mkdtemp("/tmp/opencode/workspace-boundary-");
  try {
    await WorkspaceFixture.prepare({ root: process.cwd(), destination: directory });
    const contract = `${directory}/packages/contracts/src/home-status/schemas.ts`;
    await Bun.write(
      `${directory}/apps/tv/src/probe.ts`,
      'import "@homescreen/contracts/home-status/schemas";',
    );
    expect(
      Bun.resolveSync("@homescreen/contracts/home-status/schemas", `${directory}/apps/tv`),
    ).toBe(contract);
    for (const [source, exit] of [
      ['import {z} from "zod"; export const output=z.string();', 0],
      ['import "bun"; export const output={};', 1],
    ] as const) {
      await Bun.write(contract, source);
      const child = Bun.spawnSync(
        [process.execPath, "--no-env-file", `${import.meta.dir}/boundaries.ts`],
        { cwd: directory, stdout: "pipe", stderr: "pipe", timeout: 2000 },
      );
      expect(child.exitCode, child.stderr.toString()).toBe(exit);
      if (exit) expect(child.stderr.toString()).toContain("runtime boundary");
    }
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

test("workspace imports preserve browser denial and shared contract purity without schema wildcards", () => {
  const browser = "apps/tv/src/probe.ts";
  for (const specifier of [
    "@homescreen/server/testing/tls",
    "@homescreen/tooling/runtime",
    "../../server/src/modules/actions/schemas",
    "@t3-oss/env-core",
  ]) {
    expect(boundaries.check(new Map([[browser, `import "${specifier}";`]])).join()).toContain(
      "runtime boundary",
    );
  }
  const contract = "packages/contracts/src/home-status/schemas.ts";
  for (const source of [
    'import "@homescreen/server/testing/tls";',
    'import "@homescreen/tooling/runtime";',
    'import "hono";',
    'import "bun";',
    'export const output = Bun.file("secret");',
  ]) {
    expect(boundaries.check(new Map([[contract, source]])).length).toBeGreaterThan(0);
  }
  expect(
    boundaries.check(
      new Map([
        [browser, 'import "@homescreen/contracts/home-status/schemas";'],
        [contract, 'import {z} from "zod"; export const output = z.string();'],
      ]),
    ),
  ).toEqual([]);
});

test("owned media contracts allow declarative Zod constraints and proven local composition, never callbacks or parsing", () => {
  const file = "packages/contracts/src/media-catalog/schemas.ts";
  const source =
    'import { z } from "zod"; const region=z.enum(["US","GB"]); const base=z.strictObject({id:z.int().positive(),image:z.url().regex(/^https:/).nullable()}); export const output=base.extend({votes:z.int().nonnegative(),region:region.default("US")});';
  expect(boundaries.check(new Map([[file, source]]))).toEqual([]);
  for (const invalid of [
    source.replace("base.extend", "base.parse"),
    source.replace('region.default("US")', "region.transform(value => fetch(value))"),
    source.replace("const base=z.strictObject", "const base=fetch"),
  ])
    expect(boundaries.check(new Map([[file, invalid]])).join()).toContain("pure generated");
  expect(
    boundaries
      .check(
        new Map([
          ["apps/tv/src/modules/discovery/probe.ts", 'const data = fetch("/media/catalog");'],
        ]),
      )
      .join(),
  ).toContain("restricted media transport");
});

test("generated TV schemas prove Zod root bindings and local declarations before composition", () => {
  const file = "apps/tv/src/modules/media-api/generated/tv-probe.generated.ts";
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
    expect(boundaries.check(new Map([["apps/tv/src/store.ts", statement]]))).toEqual([]);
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
    expect(boundaries.check(new Map([["apps/tv/src/store.ts", statement]])).join()).toContain(
      "mixed renderer",
    );
});

test("the boundary entry includes runtime browser fixtures and excludes historical data", async () => {
  const directory = await mkdtemp("/tmp/opencode/boundaries-unit-");
  try {
    await Bun.write(
      `${directory}/packages/tooling/src/lint/fixtures/historical.ts`,
      'import "react";',
    );
    await Bun.write(
      `${directory}/packages/tooling/src/testing/fixtures/invalid.data.ts`,
      'import "react";',
    );
    for (const [body, exit] of [
      ["export const value=1;", 0],
      ['import "react";', 1],
    ] as const) {
      await Bun.write(`${directory}/packages/tooling/src/testing/fixtures/valid.ts`, body);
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
      "apps/tv/src/modules/launcher/main.ts",
      'import { value } from "./private"; export const Launcher = { value };',
    ],
    [
      "apps/tv/src/modules/launcher/private.ts",
      'import { button } from "../../components/button"; import { value } from "../../lib/value"; export { button, value };',
    ],
    ["apps/tv/src/components/button.ts", "export const button = 1;"],
    ["apps/tv/src/lib/value.ts", "export const value = 1;"],
    [
      "apps/tv/src/App.ts",
      'import { Launcher } from "./modules/launcher/main"; console.log(Launcher);',
    ],
  ]);
  expect(boundaries.check(files)).toEqual([]);
});

test("primitives cannot reach policy or runtimes through lib, re-exports or dynamic imports", () => {
  for (const forbidden of [
    "@tanstack/preact-query",
    "webos-service",
    "@homescreen/server/testing/tls",
    "../modules/launcher/main",
  ]) {
    const files = new Map([
      ["apps/tv/src/components/button.ts", 'import "../lib/bridge";'],
      ["apps/tv/src/lib/bridge.ts", `export * from "${forbidden}";`],
    ]);
    expect(boundaries.check(files).join("\n")).toContain("primitive dependency");
  }
});

test("private entry and cross-runtime imports fail, pure public schemas pass", () => {
  expect(
    boundaries
      .check(new Map([["apps/tv/src/App.ts", 'import "./modules/launcher/private";']]))
      .join(),
  ).toContain("private module");
  expect(
    boundaries
      .check(new Map([["apps/tv/src/App.ts", 'import "@homescreen/tooling/runtime";']]))
      .join(),
  ).toContain("runtime boundary");
  expect(boundaries.check(new Map([["native/controller.ts", 'import "bun";']])).join()).toContain(
    "runtime boundary",
  );
  expect(
    boundaries.check(
      new Map([
        ["apps/tv/src/App.ts", 'import "@homescreen/contracts/home-status/schemas";'],
        [
          "packages/contracts/src/home-status/schemas.ts",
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
        [
          "apps/tv/src/modules/launcher/main.ts",
          "export const Launcher = {}; export type Id = string;",
        ],
      ]),
    ),
  ).toEqual([]);
  expect(
    boundaries
      .check(
        new Map([
          [
            "apps/tv/src/modules/launcher/main.ts",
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
        [
          "apps/tv/src/components/button.test.tsx",
          'import {test} from "bun:test"; test("ok", () => {});',
        ],
      ]),
    ),
  ).toEqual([]);
  expect(
    boundaries
      .check(
        new Map([
          ["apps/tv/src/components/button.tsx", 'import "./button.test";'],
          ["apps/tv/src/components/button.test.ts", "export const testOnly = 1;"],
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
          "apps/tv/src/modules/launcher/main.ts",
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
        .check(
          new Map([
            ["apps/tv/src/modules/launcher/main.ts", `export const Launcher = {}; ${extra}`],
          ]),
        )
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
        new Map([["apps/tv/src/modules/launcher/main.ts", `export const Launcher = {}; ${extra}`]]),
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
    expect(
      boundaries.check(new Map([["apps/tv/src/App.ts", `import "${module}";`]])).join(),
    ).toContain("runtime boundary");
  }
  expect(boundaries.check(new Map([["apps/tv/src/App.ts", 'import "preact";']]))).toEqual([]);
});

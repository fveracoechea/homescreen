import { expect, test } from "bun:test";
// Bun has no temporary-directory or recursive-removal API.
import { mkdtemp, rm } from "node:fs/promises";
import { boundaries } from "./boundaries";

test("historical public server factory snapshots are rejected, including renamed factories", async () => {
  for (const [module, name] of [
    ["home-status", "HomeStatus"],
    ["actions", "Actions"],
    ["media-catalog", "MediaCatalog"],
    ["access", "Access"],
    ["recommendations", "Recommendations"],
  ]) {
    const snapshot = await Bun.file(
      `${import.meta.dir}/fixtures/server-factories/${module}.ts`,
    ).text();
    const file = `apps/server/src/modules/${module}/main.ts`;
    for (const member of ["create", "prepare"]) {
      const source = snapshot.replace("  create(", `  ${member}(`);
      expect(boundaries.check(new Map([[file, source]]))).toEqual([
        `${file}: ${name}.${member} returns behavior; expose an operation over runtime data instead`,
      ]);
    }
  }
});

test("public server operations reject direct behavior returns independently of operation names", () => {
  for (const operation of [
    "prepare() { return { read() {} }; }",
    "prepare() { return { execute: () => {} }; }",
    "prepare() { function admit() {} return { admit }; }",
    "prepare() { const admit = function() {}; return { admit }; }",
    "prepare() { const admit = () => {}; return { admit }; }",
    "prepare: () => ({ read() {} })",
    "prepare() { return () => {}; }",
  ]) {
    const file = "apps/server/src/modules/probe/main.ts";
    expect(
      boundaries.check(new Map([[file, `export const Probe = { ${operation} };`]])).join(),
    ).toContain("Probe.prepare returns behavior");
  }
  expect(
    boundaries
      .check(
        new Map([
          [
            "apps/server/src/modules/probe/main.ts",
            "function prepare() { return { read() {} }; } export const Probe = { prepare };",
          ],
        ]),
      )
      .join(),
  ).toContain("Probe.prepare returns behavior");
});

test("server return analysis is shallow, operation-local and preserves injection and adapters", async () => {
  for (const operation of [
    "prepare() { return { status: 200, headers: new Headers() }; }",
    "prepare(read: () => string) { return { value: read() }; }",
    "prepare(client: { read(): string }) { return { source: { client } }; }",
    "prepare() { [1].map(() => { return { read() {} }; }); return { value: 1 }; }",
    "prepare() { function privateFactory() { return { read() {} }; } return privateFactory(); }",
    "prepare() { const facade = { read() {} }; return facade; }",
    "prepare() { return { ...facade }; }",
    "prepare() { return { [key]: () => {} }; }",
  ])
    expect(
      boundaries.check(
        new Map([
          ["apps/server/src/modules/probe/main.ts", `export const Probe = { ${operation} };`],
        ]),
      ),
    ).toEqual([]);
  const current = new Map<string, string>();
  for await (const file of new Bun.Glob("apps/server/src/modules/*/main.ts").scan())
    current.set(file, await Bun.file(file).text());
  expect(boundaries.check(current)).toEqual([]);
  for (const [module, name, member] of [
    ["http", "Http", "createTransport"],
    ["home-status", "HomeStatus", "client"],
    ["access", "Access", "listen"],
  ]) {
    const file = `apps/server/src/modules/${module}/main.ts`;
    expect(
      boundaries.check(
        new Map([[file, `export const ${name} = { ${member}() { return () => {}; } };`]]),
      ),
    ).toEqual([]);
    expect(
      boundaries.check(
        new Map([[file, `export const ${name} = { prepare() { return () => {}; } };`]]),
      ),
    ).not.toEqual([]);
  }
});

test("app server capabilities share one host runtime and browser crossings remain schema-only", () => {
  for (const [entry, source] of [
    ["modules/access/main.ts", "export const Access = {};"],
    ["modules/home-status/main.ts", "export const HomeStatus = {};"],
    ["modules/http/main.ts", "export const Http = {};"],
    ["modules/config/main.ts", "export const Config = {};"],
    ["lib/dispatch.ts", "export function dispatch() {}"],
    ["tmdb-env.server.ts", ""],
  ] as const) {
    const file = `apps/server/src/${entry}`;
    expect(
      boundaries.check(
        new Map([
          ["apps/server/src/main.ts", `import './${entry}';`],
          [file, source],
        ]),
      ),
    ).toEqual([]);
  }
  for (const file of ["apps/tv/src/modules/home-control/main.ts"]) {
    expect(
      boundaries
        .check(
          new Map([
            ["apps/server/src/main.ts", `import '../../../${file}';`],
            [file, ""],
          ]),
        )
        .join(),
    ).toContain("runtime boundary");
  }
  for (const file of [
    "apps/tv/src/probe.ts",
    "apps/tv/src/components/probe.ts",
    "native/probe.ts",
  ]) {
    for (const specifier of ["hono", "hono/bun", "@homescreen/server/testing/tls"]) {
      const text = `import '${specifier}';`;
      const resolved = text;
      expect(
        boundaries
          .check(
            new Map([
              [file, resolved],
              ["apps/server/src/main.ts", ""],
              ["apps/server/src/modules/config/env.server.ts", ""],
            ]),
          )
          .join(),
      ).toContain("boundary");
    }
  }
});

test("the configured boundary command discovers app-server files", async () => {
  const directory = await mkdtemp("/tmp/opencode/hono-boundary-");
  try {
    for (const [source, exit] of [
      ["export const probe = 1;", 0],
      ["import '../../tv/src/main';", 1],
    ] as const) {
      await Bun.write(`${directory}/apps/server/src/main.ts`, source);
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

test("server modules expose one named object and keep collaborators private", () => {
  const files = new Map([
    ["apps/server/src/modules/home-status/main.ts", "export const HomeStatus = {};"],
    ["apps/server/src/modules/home-status/upstream.ts", "export const read = () => {};"],
    ["apps/server/src/main.ts", 'import "./modules/home-status/main";'],
  ]);
  expect(boundaries.check(files)).toEqual([]);
  files.set("apps/server/src/main.ts", 'import "./modules/home-status/upstream";');
  expect(boundaries.check(files).join()).toContain("private module import");
  files.set("apps/server/src/main.ts", 'import "./modules/home-status/main";');
  files.set("apps/server/src/modules/home-status/main.ts", "export function create() {}");
  expect(boundaries.check(files).join()).toContain("HomeStatus interface object");
});

test("server fixture sharing does not expose browser module internals", () => {
  expect(
    boundaries.check(
      new Map([
        ["apps/server/src/modules/config/main.test.ts", 'import "../access/security.fixture";'],
        ["apps/server/src/modules/access/security.fixture.ts", "export const input = {};"],
      ]),
    ),
  ).toEqual([]);
  expect(
    boundaries
      .check(
        new Map([
          ["apps/tv/src/App.test.ts", 'import "./modules/home-control/private.fixture";'],
          ["apps/tv/src/modules/home-control/private.fixture.ts", "export const input = {};"],
        ]),
      )
      .join(),
  ).toContain("private module import");
});

test("browser RPC permits only the public type entry and Hono's client runtime", () => {
  const file = "apps/tv/src/modules/home-control/client.ts";
  for (const source of [
    'import type { AppType } from "@homescreen/server/rpc"; import { hc } from "hono/client";',
    'import { type AppType } from "@homescreen/server/rpc";',
    'export { type AppType } from "@homescreen/server/rpc";',
    'console.log("@homescreen/server/rpc");',
  ])
    expect(boundaries.check(new Map([[file, source]]))).toEqual([]);
  for (const source of [
    'import { AppType } from "@homescreen/server/rpc";',
    'import "@homescreen/server/rpc";',
    'import {} from "@homescreen/server/rpc";',
    'export {} from "@homescreen/server/rpc";',
    'export { AppType } from "@homescreen/server/rpc";',
    'const rpc = import("@homescreen/server/rpc");',
    'const rpc = require("@homescreen/server/rpc");',
    'import type { app } from "@homescreen/server/main";',
    'import type { Bindings } from "../../../../server/src/bindings";',
    'import { Hono } from "hono";',
    'import { Hono } from "hono/tiny";',
  ])
    expect(boundaries.check(new Map([[file, source]])).join()).toContain("boundary");
});

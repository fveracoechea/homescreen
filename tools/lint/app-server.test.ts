import { expect, test } from "bun:test";
// Bun has no temporary-directory or recursive-removal API.
import { mkdtemp, rm } from "node:fs/promises";
import { boundaries } from "./boundaries";

test("app server capabilities share one host runtime and browser crossings remain schema-only", () => {
  for (const [entry, source] of [
    ["modules/access/main.ts", "export const Access = {};"],
    ["modules/home-status/main.ts", "export const HomeStatus = {};"],
    ["modules/http/main.ts", "export const Http = {};"],
    ["host-config.ts", ""],
    ["tmdb-env.server.ts", ""],
  ] as const) {
    const file = `app-server/src/${entry}`;
    expect(
      boundaries.check(
        new Map([
          ["app-server/src/main.ts", `import './${entry}';`],
          [file, source],
        ]),
      ),
    ).toEqual([]);
  }
  for (const file of ["src/modules/home-control/main.ts"]) {
    expect(
      boundaries
        .check(
          new Map([
            ["app-server/src/main.ts", `import '../../${file}';`],
            [file, ""],
          ]),
        )
        .join(),
    ).toContain("runtime boundary");
  }
  for (const file of ["src/probe.ts", "src/components/probe.ts", "native/probe.ts"]) {
    for (const specifier of [
      "hono",
      "hono/bun",
      "../app-server/src/main",
      "../app-server/src/env.server",
      "../app-server/src/host-config",
      "../app-server/src/tmdb-env.server",
      "../app-server/src/modules/home-status/main",
      "../app-server/src/modules/access/main",
      "../app-server/src/modules/http/main",
    ]) {
      const text = `import '${specifier}';`;
      const resolved = file.startsWith("src/components/")
        ? text.replaceAll("../app-server", "../../app-server")
        : text;
      expect(
        boundaries
          .check(
            new Map([
              [file, resolved],
              ["app-server/src/main.ts", ""],
              ["app-server/src/env.server.ts", ""],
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
      ["import '../../src/main';", 1],
    ] as const) {
      await Bun.write(`${directory}/app-server/src/main.ts`, source);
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
    ["app-server/src/modules/home-status/main.ts", "export const HomeStatus = {};"],
    ["app-server/src/modules/home-status/upstream.ts", "export const read = () => {};"],
    ["app-server/src/main.ts", 'import "./modules/home-status/main";'],
  ]);
  expect(boundaries.check(files)).toEqual([]);
  files.set("app-server/src/main.ts", 'import "./modules/home-status/upstream";');
  expect(boundaries.check(files).join()).toContain("private module import");
  files.set("app-server/src/main.ts", 'import "./modules/home-status/main";');
  files.set("app-server/src/modules/home-status/main.ts", "export function create() {}");
  expect(boundaries.check(files).join()).toContain("HomeStatus interface object");
});

test("server fixture sharing does not expose browser module internals", () => {
  expect(
    boundaries.check(
      new Map([
        ["app-server/src/host-config.test.ts", 'import "./modules/access/security.fixture";'],
        ["app-server/src/modules/access/security.fixture.ts", "export const input = {};"],
      ]),
    ),
  ).toEqual([]);
  expect(
    boundaries
      .check(
        new Map([
          ["src/App.test.ts", 'import "./modules/home-control/private.fixture";'],
          ["src/modules/home-control/private.fixture.ts", "export const input = {};"],
        ]),
      )
      .join(),
  ).toContain("private module import");
});

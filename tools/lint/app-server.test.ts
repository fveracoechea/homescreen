import { expect, test } from "bun:test";
// Bun has no temporary-directory or recursive-removal API.
import { mkdtemp, rm } from "node:fs/promises";
import { boundaries } from "./boundaries";

test("same-host reuse permits only explicit companion entries and browser crossings remain schema-only", () => {
  for (const entry of [
    "access/main.ts",
    "home-status/main.ts",
    "http/main.ts",
    "config.ts",
    "env.server.ts",
  ]) {
    const file = `companion/src/${entry}`;
    expect(
      boundaries.check(
        new Map([
          ["app-server/src/main.ts", `import '../../${file}';`],
          [file, ""],
        ]),
      ),
    ).toEqual([]);
  }
  for (const file of [
    "companion/src/home-status/upstream.ts",
    "companion/src/access/tunnel.ts",
    "src/modules/home-control/main.ts",
  ]) {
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

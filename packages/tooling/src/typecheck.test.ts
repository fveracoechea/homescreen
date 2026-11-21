import { expect, test } from "bun:test";
import { WorkspaceFixture } from "./testing/workspace";
// Bun has no directory lifecycle, canonical-path or symlink APIs.
import { mkdir, mkdtemp, rm } from "node:fs/promises";

await mkdir("/tmp/opencode", { recursive: true });

test("the typecheck entry checks executable browser fixtures but not invalid data", async () => {
  const directory = await mkdtemp("/tmp/opencode/typecheck-unit-");
  try {
    await WorkspaceFixture.prepare({ root: process.cwd(), destination: directory });
    await Bun.write(`${directory}/packages/tooling/src/probe.ts`, "export const value = 1;");
    await Bun.write(
      `${directory}/packages/tooling/src/testing/fixtures/invalid.data.ts`,
      "invalid syntax !!",
    );
    const fixture = `${directory}/packages/tooling/src/testing/fixtures/valid.ts`;
    for (const [value, exit] of [
      ["'valid'", 0],
      ["123", 1],
    ] as const) {
      await Bun.write(fixture, `export const value: string = ${value};`);
      const child = Bun.spawnSync([process.execPath, `${import.meta.dir}/typecheck.ts`], {
        cwd: directory,
        env: process.env,
        stdout: "pipe",
        stderr: "pipe",
        timeout: 1500,
      });
      expect(child.exitCode, child.stdout.toString() + child.stderr.toString()).toBe(exit);
      if (exit)
        expect(child.stdout.toString()).toContain("packages/tooling/src/testing/fixtures/valid.ts");
    }
    await Bun.write(fixture, "export const value = 'valid';");
    for (const source of [
      "apps/server/src/probe.ts",
      "apps/server/src/probe.test.ts",
      "apps/server/src/rpc.ts",
    ]) {
      let rpc = "";
      if (source.endsWith("/rpc.ts")) {
        for await (const file of new Bun.Glob("apps/server/src/**/*.ts").scan())
          if (!file.endsWith(".test.ts")) await Bun.write(`${directory}/${file}`, Bun.file(file));
        rpc = await Bun.file(source).text();
      }
      for (const [value, exit] of [
        ["'valid'", 0],
        ["123", 1],
      ] as const) {
        await Bun.write(`${directory}/${source}`, `${rpc}export const value: string = ${value};`);
        const child = Bun.spawnSync(
          [process.execPath, "--no-env-file", `${import.meta.dir}/typecheck.ts`],
          {
            cwd: directory,
            stdout: "pipe",
            stderr: "pipe",
            timeout: 15000,
          },
        );
        expect(child.exitCode, child.stdout.toString() + child.stderr.toString()).toBe(exit);
        if (exit) expect(child.stdout.toString()).toContain(source);
      }
      await Bun.write(`${directory}/${source}`, `${rpc}export const value = 'valid';`);
    }
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
}, 30000);

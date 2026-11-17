import { expect, test } from "bun:test";
// Bun has no directory lifecycle, canonical-path or symlink APIs.
import { mkdir, mkdtemp, rm, symlink, realpath } from "node:fs/promises";

await mkdir("/tmp/opencode", { recursive: true });

test("the typecheck entry checks executable browser fixtures but not invalid data", async () => {
  const directory = await mkdtemp("/tmp/opencode/typecheck-unit-");
  try {
    let parent = import.meta.dir;
    let dependencies: string | undefined;
    while (parent && !dependencies) {
      dependencies = await realpath(`${parent}/node_modules`).catch((error: unknown) => {
        if (error instanceof Error && "code" in error && error.code === "ENOENT") return undefined;
        throw error;
      });
      parent = parent.slice(0, parent.lastIndexOf("/"));
    }
    if (!dependencies) throw new Error("Installed dependencies were not found");
    await symlink(dependencies, `${directory}/node_modules`, "dir");
    for (const file of [
      "tsconfig.base.json",
      "tsconfig.tools.json",
      "tsconfig.browser-fixtures.json",
      "tsconfig.app-server.json",
      "tsconfig.tests.json",
    ])
      await Bun.write(`${directory}/${file}`, Bun.file(`${import.meta.dir}/../${file}`));
    await Bun.write(`${directory}/tools/probe.ts`, "export const value = 1;");
    await Bun.write(`${directory}/tools/testing/fixtures/invalid.data.ts`, "invalid syntax !!");
    const fixture = `${directory}/tools/testing/fixtures/valid.ts`;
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
      if (exit) expect(child.stdout.toString()).toContain("tools/testing/fixtures/valid.ts");
    }
    await Bun.write(fixture, "export const value = 'valid';");
    for (const source of ["app-server/src/probe.ts", "app-server/src/probe.test.ts"]) {
      for (const [value, exit] of [
        ["'valid'", 0],
        ["123", 1],
      ] as const) {
        await Bun.write(`${directory}/${source}`, `export const value: string = ${value};`);
        const child = Bun.spawnSync(
          [process.execPath, "--no-env-file", `${import.meta.dir}/typecheck.ts`],
          {
            cwd: directory,
            stdout: "pipe",
            stderr: "pipe",
            timeout: 3000,
          },
        );
        expect(child.exitCode, child.stdout.toString() + child.stderr.toString()).toBe(exit);
        if (exit) expect(child.stdout.toString()).toContain(source);
      }
      await Bun.write(`${directory}/${source}`, "export const value = 'valid';");
    }
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

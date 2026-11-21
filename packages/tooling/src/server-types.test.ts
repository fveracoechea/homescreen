import { expect, test } from "bun:test";
// Bun has no temporary-directory or recursive-removal API.
import { mkdtemp, rm } from "node:fs/promises";
import { buildServerTypes } from "./server-types";
import { validateServerTypes } from "./server-types-consumer";
import { WorkspaceFixture } from "./testing/workspace";

test("the public RPC declaration preserves route inference in browser-only TypeScript 6 and 7 consumers", async () => {
  await buildServerTypes();
  await validateServerTypes();
  expect(() => import.meta.resolve("@homescreen/server/rpc")).toThrow();
}, 90000);

test("ordinary typechecking rejects transitive host declarations even when server compilation accepts them", async () => {
  const directory = await mkdtemp("/tmp/opencode/rpc-leak-");
  try {
    await WorkspaceFixture.prepare({ root: process.cwd(), destination: directory });
    for (const file of [
      "package.json",
      "packages/tooling/src/typecheck.ts",
      "packages/tsconfig/base.json",
    ])
      await Bun.write(`${directory}/${file}`, Bun.file(file));
    for await (const file of new Bun.Glob("apps/server/src/**/*.ts").scan())
      if (!file.endsWith(".test.ts")) await Bun.write(`${directory}/${file}`, Bun.file(file));
    const rpc = `${directory}/apps/server/src/rpc.ts`;
    await Bun.write(
      `${directory}/apps/server/src/rpc-host-leak.ts`,
      'import type { Server } from "node:net"; export interface RpcHostLeak { listener: Server }',
    );
    await Bun.write(
      rpc,
      `${await Bun.file(rpc).text()}\nexport type { RpcHostLeak } from "./rpc-host-leak";\n`,
    );
    const result = Bun.spawnSync([process.execPath, "run", "typecheck"], {
      cwd: directory,
      stdout: "pipe",
      stderr: "pipe",
      timeout: 60000,
    });
    const output = result.stdout.toString() + result.stderr.toString();
    expect(result.exitCode, output).not.toBe(0);
    expect(output).toContain("node:net");
    expect(output).toContain("RPC browser consumer");
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
}, 90000);

import { WorkspaceFixture } from "../testing/workspace";
import { expect, test } from "bun:test";
// Bun has no directory lifecycle, canonical-path or symlink APIs.
import { mkdir, mkdtemp, rm } from "node:fs/promises";

await mkdir("/tmp/opencode", { recursive: true });

test("typed fallback checks executable browser fixture hooks and ignores historical data", async () => {
  const directory = await mkdtemp("/tmp/opencode/fallback-unit-");
  try {
    await WorkspaceFixture.prepare({ root: process.cwd(), destination: directory });
    await Bun.write(
      `${directory}/packages/tooling/src/lint/fixtures/historical.ts`,
      "invalid syntax !!",
    );
    await Bun.write(
      `${directory}/packages/tooling/src/testing/fixtures/invalid.data.ts`,
      "invalid syntax !!",
    );
    const fixture = `${directory}/packages/tooling/src/testing/fixtures/valid.ts`;
    for (const [body, exit] of [
      ["useState(1);", 0],
      ["if (flag) useState(1);", 1],
    ] as const) {
      await Bun.write(
        fixture,
        `import {useState} from 'preact/hooks';export function useFixture(flag:boolean){${body}}`,
      );
      const child = Bun.spawnSync([process.execPath, `${import.meta.dir}/fallback.ts`], {
        cwd: directory,
        env: process.env,
        stdout: "pipe",
        stderr: "pipe",
        timeout: 5000,
      });
      expect(child.exitCode, child.stdout.toString() + child.stderr.toString()).toBe(exit);
      if (exit) expect(child.stdout.toString()).toContain("rules-of-hooks");
    }
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
}, 15000);

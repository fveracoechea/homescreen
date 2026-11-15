import { expect, test } from "bun:test";
// Bun has no directory creation, temporary-directory or recursive removal API.
import { mkdir, mkdtemp, rm } from "node:fs/promises";
import { runIsolated } from "./process";

test("the browser child preserves an actual assertion failure and writes diagnostics", async () => {
  const directory = await mkdtemp("/tmp/opencode/hc-");
  try {
    await Bun.write(`${directory}/index.html`, "<!doctype html><h1>Failure fixture</h1>");
    await mkdir(`${directory}/runtime`);
    const result = await runIsolated(
      [
        process.execPath,
        "tools/testing/browser-case.ts",
        "failure",
        Bun.pathToFileURL(`${directory}/index.html`).href,
        directory,
      ],
      5000,
      { PATH: process.env.PATH ?? "", HOME: `${directory}/home`, TMPDIR: `${directory}/runtime` },
    );
    expect(result.exit).toBe(1);
    expect(result.timedOut).toBe(false);
    expect(await Bun.file(`${directory}/failure.json`).text()).toContain("injected failure");
    expect(await Bun.file(`${directory}/failure.png`).exists()).toBe(true);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

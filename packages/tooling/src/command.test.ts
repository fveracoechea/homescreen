import { expect, test } from "bun:test";
// Bun has no temporary-directory, listing or recursive-removal API.
import { mkdtemp, readdir, rm } from "node:fs/promises";

test("the root Intent command resolves the owning dependency's CLI without auto-install", () => {
  const child = Bun.spawnSync([process.execPath, "--no-env-file", "run", "intent", "--help"], {
    stdout: "pipe",
    stderr: "pipe",
    timeout: 5000,
  });
  expect(child.exitCode, child.stdout.toString() + child.stderr.toString()).toBe(0);
  expect(child.stdout.toString()).toContain("intent");
  expect(child.stdout.toString()).toContain("list");
});

test("documented Intent list and load commands use installed tooling with an empty external cache", async () => {
  const instructions = await Bun.file("AGENTS.md").text();
  const list = /`(bun[^`]+ intent list)`/.exec(instructions)?.[1];
  const load = /`(bun[^`]+ intent load <package>#<skill>)`/.exec(instructions)?.[1];
  expect(list).toBe("bun --no-env-file run intent list");
  expect(load).toBe("bun --no-env-file run intent load <package>#<skill>");
  if (!list || !load) throw new Error("Missing installed Intent instructions");
  const cache = await mkdtemp("/tmp/opencode/intent-command-cache-");
  try {
    for (const command of [list, load.replace("<package>#<skill>", "--help")]) {
      const child = Bun.spawnSync([process.execPath, ...command.split(" ").slice(1)], {
        env: { ...process.env, BUN_INSTALL_CACHE_DIR: cache },
        stdout: "pipe",
        stderr: "pipe",
        timeout: 5000,
      });
      expect(child.exitCode, child.stdout.toString() + child.stderr.toString()).toBe(0);
      expect(child.stdout.toString()).not.toBe("");
      expect(child.stderr.toString()).not.toContain("bunx");
      if (command.includes("load")) expect(child.stdout.toString()).toContain("load");
    }
    expect(await readdir(cache)).toEqual([]);
  } finally {
    await rm(cache, { recursive: true, force: true });
  }
});

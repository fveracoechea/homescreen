import { expect, test } from "bun:test";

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

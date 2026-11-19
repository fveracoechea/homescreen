import { expect, test } from "bun:test";
// Bun has no directory creation, temporary-directory or recursive-removal API.
import { mkdir, mkdtemp, rm } from "node:fs/promises";

test("the named Hono entry imports and executes without configuration or an automatic listener", async () => {
  await mkdir("/tmp/opencode", { recursive: true });
  const directory = await mkdtemp("/tmp/opencode/hono-entry-");
  let guard: Bun.Server<undefined> | undefined;
  const environment = process.env.__STRYKER_ACTIVE_MUTANT__
    ? { __STRYKER_ACTIVE_MUTANT__: process.env.__STRYKER_ACTIVE_MUTANT__ }
    : {};
  try {
    guard = Bun.serve({ hostname: "127.0.0.1", port: 0, fetch: () => new Response() });
    const probe = `${directory}/default.ts`;
    await Bun.write(
      probe,
      `import { Hono } from ${JSON.stringify(import.meta.resolve("hono"))}; export default new Hono();`,
    );
    const automatic = Bun.spawnSync(
      [process.execPath, "--no-env-file", `--port=${guard.port}`, probe],
      { env: environment, stdout: "pipe", stderr: "pipe", timeout: 2000 },
    );
    expect(automatic.exitCode).not.toBe(0);
    expect(automatic.stderr.toString()).toContain("EADDRINUSE");
    const entry = new URL("./main.ts", import.meta.url).pathname;
    const executed = Bun.spawnSync(
      [process.execPath, "--no-env-file", `--port=${guard.port}`, entry],
      { env: environment, stdout: "pipe", stderr: "pipe", timeout: 2000 },
    );
    expect(executed.exitCode, executed.stderr.toString()).toBe(0);
    expect(executed.stdout.toString()).toBe("");
    expect(executed.stderr.toString()).toBe("");
    const imported = Bun.spawnSync(
      [
        process.execPath,
        "--no-env-file",
        "--eval",
        `
        import { Hono } from ${JSON.stringify(import.meta.resolve("hono"))};
        const { app } = await import(${JSON.stringify(entry)});
        if (!(app instanceof Hono)) throw new Error("Not a native Hono app");
      `,
      ],
      { env: environment, stdout: "pipe", stderr: "pipe", timeout: 2000 },
    );
    expect(imported.exitCode, imported.stderr.toString()).toBe(0);
    expect(imported.stdout.toString()).toBe("");
    expect(imported.stderr.toString()).toBe("");
  } finally {
    await guard?.stop(true);
    await rm(directory, { recursive: true, force: true });
  }
});

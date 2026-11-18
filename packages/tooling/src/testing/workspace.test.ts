import { expect, test } from "bun:test";
// Bun has no temporary-directory, metadata or recursive-removal API.
import { mkdtemp, realpath, rm, lstat } from "node:fs/promises";
import { WorkspaceFixture } from "./workspace";

test("synthetic workspace exports resolve copied contracts and observe local edits", async () => {
  const root = process.cwd();
  const destination = await mkdtemp("/tmp/opencode/workspace-resolution-");
  const contract = "packages/contracts/src/home-status/schemas.ts";
  const original = await Bun.file(contract).text();
  try {
    await WorkspaceFixture.prepare({ root, destination });
    expect((await lstat(`${destination}/apps/tv/node_modules`)).isSymbolicLink()).toBe(false);
    expect(await realpath(`${destination}/apps/tv/node_modules/@homescreen/contracts`)).toBe(
      `${destination}/packages/contracts`,
    );
    await Bun.write(
      `${destination}/${contract}`,
      original.replace('z.literal("primary")', 'z.literal("snapshot")'),
    );
    await Bun.write(
      `${destination}/apps/tv/src/probe.ts`,
      'import { statusParams } from "@homescreen/contracts/home-status/schemas"; if (!statusParams.safeParse({key:"snapshot"}).success || statusParams.safeParse({key:"primary"}).success) throw new Error("Original contract escaped into the snapshot"); console.log(import.meta.resolve("@homescreen/contracts/home-status/schemas"));',
    );
    const child = Bun.spawnSync(
      [process.execPath, "--no-env-file", "--no-install", "apps/tv/src/probe.ts"],
      { cwd: destination, stdout: "pipe", stderr: "pipe", timeout: 3000 },
    );
    expect(child.exitCode, child.stderr.toString()).toBe(0);
    expect(child.stdout.toString()).toContain(`${destination}/${contract}`);
    expect(await Bun.file(contract).text()).toBe(original);
  } finally {
    await rm(destination, { recursive: true, force: true });
  }
});

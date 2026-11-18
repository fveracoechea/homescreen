import { expect, test } from "bun:test";
// Bun has no temporary-directory, canonical-path, symlink or recursive-removal API.
import { mkdtemp, realpath, symlink, rm } from "node:fs/promises";
import { z } from "zod";

test("the TV preview command builds an explicit fixed-file mock without changing ordinary startup", async () => {
  const directory = await mkdtemp("/tmp/opencode/tv-preview-");
  try {
    await symlink(await realpath("node_modules"), `${directory}/node_modules`, "dir");
    for (const file of [
      "package.json",
      "bun.lock",
      "index.html",
      "app-server/src/modules/home-status/schemas.ts",
      "tools/media-api/develop.ts",
      ...Array.from(new Bun.Glob("tools/build/*.ts").scanSync()),
      ...Array.from(new Bun.Glob("tools/lint/*.ts").scanSync()),
      ...Array.from(new Bun.Glob("src/**/*").scanSync({ onlyFiles: true })),
    ])
      await Bun.write(`${directory}/${file}`, Bun.file(file));
    const child = Bun.spawnSync([process.execPath, "--no-env-file", "run", "dev:tv"], {
      cwd: directory,
      stdout: "pipe",
      stderr: "pipe",
      timeout: 15000,
    });
    expect(child.exitCode, child.stdout.toString() + child.stderr.toString()).toBe(0);
    expect(child.stdout.toString()).toContain("dist/tv/index.html");
    expect(await Bun.file(`${directory}/dist/tv/index.html`).text()).toBe(
      await Bun.file("index.html").text(),
    );
    const javascript = await Bun.file(`${directory}/dist/tv/main.js`).text();
    expect(javascript).toContain("TV HTTP scenario");
    expect(javascript).toContain("Game of Thrones");
    expect(javascript).not.toContain("@get/3/tv/:series_id/watch/providers");
    const metadata = z
      .object({ inputs: z.record(z.string(), z.unknown()) })
      .parse(await Bun.file(`${directory}/dist/metafile.json`).json());
    expect(
      Object.keys(metadata.inputs).some((file) =>
        /msw|media-api|modules\/tv|development\//.test(file),
      ),
    ).toBe(false);
    expect(await Bun.file(`${directory}/dist/tv/styles.css`).text()).toBe(
      await Bun.file(`${directory}/dist/styles.css`).text(),
    );
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
}, 20000);

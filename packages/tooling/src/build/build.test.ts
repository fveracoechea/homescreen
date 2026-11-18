import { expect, test } from "bun:test";
// Bun has no temporary-directory creation or recursive directory removal API.
import { mkdir, mkdtemp, rm, symlink } from "node:fs/promises";
import { buildDesktop } from "./build";

await mkdir("/tmp/opencode", { recursive: true });

test("the actual build permits only the external-store hook from compat", async () => {
  const previous = process.cwd();
  const directory = await mkdtemp("/tmp/opencode/compat-build-");
  try {
    await mkdir(`${directory}/node_modules`);
    const preact = Bun.fileURLToPath(import.meta.resolve("preact/package.json"));
    await symlink(
      preact.slice(0, -"/package.json".length),
      `${directory}/node_modules/preact`,
      "dir",
    );
    await Bun.write(`${directory}/bun.lock`, Bun.file(`${previous}/bun.lock`));
    await Bun.write(`${directory}/apps/tv/index.html`, "<!doctype html><title>Hook probe</title>");
    await Bun.write(`${directory}/apps/tv/src/styles.css`, "@tailwind utilities;");
    process.chdir(directory);
    await Bun.write(
      "apps/tv/src/main.tsx",
      'import {useSyncExternalStore} from "preact/compat"; console.log(useSyncExternalStore);',
    );
    await buildDesktop();
    const emitted = await Bun.file("apps/tv/dist/main.js").text();
    expect(emitted.length).toBeGreaterThan(0);
    expect(await Bun.file("apps/tv/dist/metafile.json").text()).toContain(
      "preact/compat/dist/compat.mjs",
    );
    await Bun.write("apps/tv/src/modules/probe/private.ts", "export const value=1;");
    await Bun.write(
      "apps/tv/src/main.tsx",
      'import {render} from "preact/compat"; import {value} from "./modules/probe/private"; console.log(render,value);',
    );
    let rejected = false;
    try {
      await buildDesktop();
    } catch (error) {
      if (
        !(error instanceof Error) ||
        !error.message.startsWith("apps/tv/src/main.tsx: mixed renderer preact/compat")
      )
        throw error;
      expect(error.message).toBe(
        "apps/tv/src/main.tsx: mixed renderer preact/compat\napps/tv/src/main.tsx: private module import apps/tv/src/modules/probe/private.ts",
      );
      rejected = true;
    }
    expect(rejected).toBe(true);
  } finally {
    process.chdir(previous);
    await rm(directory, { recursive: true, force: true });
  }
});

test("the desktop build emits a local classic entry and generated Tailwind CSS", async () => {
  const directory = await mkdtemp("/tmp/opencode/homescreen-build-");
  try {
    await buildDesktop(directory);
    const html = await Bun.file(`${directory}/index.html`).text();
    expect(html).toContain('<script defer src="./main.js">');
    expect(html).toContain('href="./styles.css"');
    expect(html).not.toContain('type="module"');
    expect((await Bun.file(`${directory}/main.js`).text()).includes("Dune: Part Two")).toBe(true);
    expect(await Bun.file(`${directory}/styles.css`).text()).toContain(".focus-visible\\:outline");
    expect(await Bun.file(`${directory}/styles.css`).text()).not.toContain("@tailwind");
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

test("the build command rejects a forbidden resolved renderer before bundling", async () => {
  const directory = await mkdtemp("/tmp/opencode/homescreen-build-denied-");
  const previous = process.cwd();
  try {
    await Bun.write(
      `${directory}/bun.lock`,
      JSON.stringify({ packages: { react: ["react@19.0.0"] } }),
    );
    process.chdir(directory);
    let failure: unknown;
    try {
      await buildDesktop(`${directory}/dist`);
    } catch (error) {
      failure = error;
    }
    expect(failure).toBeInstanceOf(Error);
    expect(String(failure)).toContain("Forbidden renderer dependency");
    expect(await Bun.file(`${directory}/dist/main.js`).exists()).toBe(false);
  } finally {
    process.chdir(previous);
    await rm(directory, { recursive: true, force: true });
  }
});

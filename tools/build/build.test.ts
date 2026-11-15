import { expect, test } from "bun:test";
// Bun has no temporary-directory creation or recursive directory removal API.
import { mkdir, mkdtemp, rm } from "node:fs/promises";
import { buildDesktop } from "./build";

await mkdir("/tmp/opencode", { recursive: true });

test("the desktop build emits a local classic entry and generated Tailwind CSS", async () => {
  const directory = await mkdtemp("/tmp/opencode/homescreen-build-");
  try {
    await buildDesktop(directory);
    const html = await Bun.file(`${directory}/index.html`).text();
    expect(html).toContain('<script defer src="./main.js">');
    expect(html).toContain('href="./styles.css"');
    expect(html).not.toContain('type="module"');
    expect(await Bun.file(`${directory}/main.js`).text()).toContain("Overview");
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

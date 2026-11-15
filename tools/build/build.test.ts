import { expect, test } from "bun:test";
// Bun has no temporary-directory creation or recursive directory removal API.
import { mkdtemp, rm } from "node:fs/promises";
import { buildDesktop } from "./build";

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

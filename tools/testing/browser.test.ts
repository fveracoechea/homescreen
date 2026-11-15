import { expect, test } from "bun:test";
import { selectFixtures, runCase } from "./browser";
// Bun has no directory lifecycle API.
import { mkdir, mkdtemp, rm, lstat } from "node:fs/promises";

await mkdir("/tmp/opencode", { recursive: true });

async function removePrivate(directories: readonly string[]) {
  for (const directory of directories)
    for (const name of ["home", "profile", "fixture"])
      await rm(`${directory}/${name}`, { recursive: true, force: true });
}

async function assertRemoved(paths: readonly string[]) {
  for (const path of paths) {
    let missing = false;
    try {
      await lstat(path);
    } catch (error) {
      missing = error instanceof Error && "code" in error && error.code === "ENOENT";
    }
    expect(missing).toBe(true);
  }
}

test("the browser command refuses empty or unsupported fixture discovery", () => {
  expect(() => selectFixtures([])).toThrow("No browser fixtures");
  expect(() => selectFixtures(["src/unknown.browser.tsx"])).toThrow("Unsupported browser fixture");
  expect(selectFixtures(["src/components/button.browser.tsx", "src/App.browser.tsx"])).toEqual([
    { source: "src/components/button.browser.tsx", kind: "button" },
    { source: "src/App.browser.tsx", kind: "compatibility" },
  ]);
  expect(
    selectFixtures(["src/modules/example.browser.tsx"], ["src/modules/example.browser.tsx"]),
  ).toEqual([{ source: "src/modules/example.browser.tsx", kind: "scenario" }]);
});

test("the browser runner completes an owned scenario and bounds a pending browser operation", async () => {
  const directory = await mkdtemp("/tmp/opencode/homescreen-browser-unit-success-");
  let passed = false;
  const module = "tools/testing/fixtures/runner-success.ts";
  await mkdir("tools/testing/fixtures", { recursive: true });
  try {
    await Bun.write(`${directory}/index.html`, "<!doctype html><h1>Runner success</h1>");
    await Bun.write(
      module,
      `import {expect} from 'bun:test';export const scenarios=[{name:'runner-success',source:'src/components/button.browser.tsx',async setup({fileUrl}){return {url:fileUrl,async run(view){expect(await view.evaluate("document.querySelector('h1').textContent")).toBe('Runner success');},stop(){}}}}];`,
    );
    const url = Bun.pathToFileURL(`${directory}/index.html`).href;
    const success = await runCase("scenario", url, `${directory}/success`, 15000, undefined, {
      module,
      name: "runner-success",
    });
    expect(success.exit).toBe(0);
    expect(success.timedOut).toBe(false);
    expect(success.output).toContain('"result":"passed"');
    const timeout = await runCase("timeout", url, `${directory}/timeout`, 5000);
    expect(timeout.timedOut).toBe(true);
    expect(timeout.exit).not.toBe(0);
    expect(await Bun.file(`${directory}/timeout/pending.json`).exists()).toBe(true);
    await assertRemoved([`${directory}/timeout/profile`, `${directory}/timeout/home`]);
    passed = true;
  } finally {
    await rm(module, { force: true });
    if (passed) await rm(directory, { recursive: true, force: true });
    else {
      await removePrivate([`${directory}/success`, `${directory}/timeout`]);
      console.error(`Browser unit diagnostics retained in ${directory}`);
    }
  }
}, 25000);

test("the browser runner preserves real child failures and removes its profile and home", async () => {
  const directory = await mkdtemp("/tmp/opencode/homescreen-browser-unit-failure-");
  let passed = false;
  try {
    await Bun.write(`${directory}/index.html`, "<!doctype html><h1>Runner fixture</h1>");
    const result = await runCase(
      "failure",
      Bun.pathToFileURL(`${directory}/index.html`).href,
      `${directory}/case`,
    );
    expect(result.exit).toBe(1);
    expect(result.timedOut).toBe(false);
    expect(await Bun.file(`${directory}/case/failure.json`).text()).toContain("injected failure");
    expect(await Bun.file(`${directory}/case/failure.png`).exists()).toBe(true);
    expect(await Bun.file(`${directory}/case/process.log`).text()).toContain("injected failure");
    expect(await Bun.file(`${directory}/case/result.json`).json()).toEqual(result);
    await assertRemoved([
      `${directory}/case/home`,
      `${directory}/case/profile`,
      `${directory}/case/fixture`,
    ]);
    passed = true;
  } finally {
    if (passed) await rm(directory, { recursive: true, force: true });
    else {
      await removePrivate([`${directory}/case`]);
      console.error(`Browser unit diagnostics retained in ${directory}`);
    }
  }
}, 20000);

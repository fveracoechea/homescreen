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
  expect(() => selectFixtures(["apps/tv/src/unknown.browser.tsx"])).toThrow(
    "Unsupported browser fixture",
  );
  expect(
    selectFixtures(["apps/tv/src/components/button.browser.tsx", "apps/tv/src/App.browser.tsx"]),
  ).toEqual([
    { source: "apps/tv/src/components/button.browser.tsx", kind: "button" },
    { source: "apps/tv/src/App.browser.tsx", kind: "compatibility" },
  ]);
  expect(
    selectFixtures(
      ["apps/tv/src/modules/example.browser.tsx"],
      ["apps/tv/src/modules/example.browser.tsx"],
    ),
  ).toEqual([{ source: "apps/tv/src/modules/example.browser.tsx", kind: "scenario" }]);
});

test("the real browser command refuses an empty checkout instead of succeeding without cases", async () => {
  const directory = await mkdtemp("/tmp/opencode/browser-empty-");
  try {
    const child = Bun.spawn([process.execPath, `${import.meta.dir}/browser.ts`], {
      cwd: directory,
      env: process.env,
      stdout: "pipe",
      stderr: "pipe",
      timeout: 3000,
      killSignal: "SIGKILL",
    });
    const [output, errors, code] = await Promise.all([
      new Response(child.stdout).text(),
      new Response(child.stderr).text(),
      child.exited,
    ]);
    expect(code).toBe(1);
    expect((output + errors).includes("No browser fixtures discovered")).toBe(true);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

test("the browser runner completes an owned scenario and bounds a pending browser operation", async () => {
  const directory = await mkdtemp("/tmp/opencode/homescreen-browser-unit-success-");
  let passed = false;
  const module = "packages/tooling/src/testing/fixtures/runner-success.ts";
  await mkdir("packages/tooling/src/testing/fixtures", { recursive: true });
  try {
    await Bun.write(`${directory}/index.html`, "<!doctype html><h1>Runner success</h1>");
    await Bun.write(
      module,
      `import {expect} from 'bun:test';export const scenarios=[{name:'runner-success',source:'apps/tv/src/components/button.browser.tsx',async setup({fileUrl,home,directory,artifacts}){
        expect(process.env.HOME).toBe(home);expect(process.env.XDG_CONFIG_HOME).toBe(home+'/config');expect(process.env.XDG_CACHE_HOME).toBe(home+'/cache');expect(process.env.XDG_DATA_HOME).toBe(home+'/.local/share');expect(process.env.SHELL).toBeUndefined();
        expect(directory.endsWith('/fixture')).toBe(true);await Bun.write(artifacts+'/runtime.txt',process.env.TMPDIR);
        return {url:fileUrl,async run(view){expect(await view.evaluate("document.querySelector('h1').textContent")).toBe('Runner success');},stop(){}}}}];`,
    );
    const url = Bun.pathToFileURL(`${directory}/index.html`).href;
    const success = await runCase("scenario", url, `${directory}/success`, 15000, undefined, {
      module,
      name: "runner-success",
    });
    expect(success.exit, success.output).toBe(0);
    expect(success.timedOut).toBe(false);
    expect(success.output).toContain('"result":"passed"');
    const runtime = await Bun.file(`${directory}/success/runtime.txt`).text();
    expect(runtime.startsWith("/tmp/opencode/hb-")).toBe(true);
    await assertRemoved([
      runtime,
      `${directory}/success/home`,
      `${directory}/success/profile`,
      `${directory}/success/fixture`,
    ]);
    if (process.env.__STRYKER_ACTIVE_MUTANT__) {
      const delivery: unknown = await Bun.file(`${directory}/success/mutation.json`).json();
      expect(delivery).toEqual({
        id: process.env.__STRYKER_ACTIVE_MUTANT__,
        source: `${process.cwd()}/packages/tooling/src/testing/browser-case.ts`,
        sessionSource: `${process.cwd()}/packages/tooling/src/testing/browser-session.ts`,
      });
      console.log(JSON.stringify({ mutantDelivery: delivery }));
    }
    const timeout = await runCase("timeout", url, `${directory}/timeout`, 500);
    expect(timeout.timedOut, timeout.output).toBe(true);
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
}, 85000);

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
    expect(result.exit, result.output).toBe(1);
    expect(result.timedOut).toBe(false);
    expect(await Bun.file(`${directory}/case/failure.json`).text(), result.output).toContain(
      "injected failure",
    );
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
}, 50000);

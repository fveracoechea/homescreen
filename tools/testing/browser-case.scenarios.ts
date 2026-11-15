import { expect, test } from "bun:test";
// Bun has no directory creation, temporary-directory or recursive removal API.
import { mkdir, mkdtemp, rm, lstat } from "node:fs/promises";
import { runIsolated } from "./process";
import { runCase } from "./browser";
import { z } from "zod";

await mkdir("/tmp/opencode", { recursive: true });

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

test("the browser child preserves an actual assertion failure and writes diagnostics", async () => {
  const directory = await mkdtemp("/tmp/opencode/hc-");
  try {
    await Bun.write(`${directory}/index.html`, "<!doctype html><h1>Failure fixture</h1>");
    await mkdir(`${directory}/runtime`);
    const result = await runIsolated(
      [
        process.execPath,
        "tools/testing/browser-case.ts",
        "failure",
        Bun.pathToFileURL(`${directory}/index.html`).href,
        directory,
      ],
      5000,
      {
        PATH: process.env.PATH ?? "",
        HOME: `${directory}/home`,
        TMPDIR: `${directory}/runtime`,
        ...(process.env.__STRYKER_ACTIVE_MUTANT__
          ? { __STRYKER_ACTIVE_MUTANT__: process.env.__STRYKER_ACTIVE_MUTANT__ }
          : {}),
      },
    );
    if (process.env.__STRYKER_ACTIVE_MUTANT__) {
      expect(await Bun.file(`${directory}/mutation.json`).exists()).toBe(true);
      const delivery = z
        .object({ id: z.string(), source: z.string() })
        .parse(await Bun.file(`${directory}/mutation.json`).json());
      expect(delivery.id).toBe(process.env.__STRYKER_ACTIVE_MUTANT__);
      expect(delivery.source).toBe(`${process.cwd()}/tools/testing/browser-case.ts`);
      console.log(JSON.stringify({ mutantDelivery: delivery }));
    }
    expect(result.exit).toBe(1);
    expect(result.timedOut).toBe(false);
    expect(await Bun.file(`${directory}/failure.json`).text()).toContain("injected failure");
    expect(await Bun.file(`${directory}/failure.png`).exists()).toBe(true);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

test("registered scenarios prepare isolated trust before launch and stop on browser failure", async () => {
  const directory = await mkdtemp("/tmp/opencode/registered-unit-");
  const module = "tools/testing/fixtures/runner-check.ts";
  await mkdir("tools/testing/fixtures", { recursive: true });
  try {
    await Bun.write(
      module,
      `import {expect} from 'bun:test';
      import {createTestCertificate} from '../tls';
      export const scenarios=[{name:'runner-check',source:'src/components/button.browser.tsx',async setup({directory,home,artifacts}) {
        const bus=Bun.spawnSync(['dbus-send','--session','--print-reply','--dest=org.freedesktop.DBus','/','org.freedesktop.DBus.ListActivatableNames'],{stdout:'pipe',stderr:'pipe'});
        expect(bus.exitCode).toBe(0);expect(bus.stdout.toString().match(/string "/g)?.length).toBe(1);
        const certificate=await createTestCertificate(directory+'/tls',home);
        const server=Bun.serve({hostname:'127.0.0.1',port:0,tls:certificate.tls,fetch:()=>new Response('<!doctype html><title>Registered trust</title>',{headers:{'Content-Type':'text/html'}})});
        return {url:server.url.href,async run(view){expect(await view.evaluate('document.title')).toBe('Registered trust');await Bun.write(artifacts+'/registered.png',await view.screenshot());throw new Error('registered failure');},stop(){server.stop(true);return Bun.write(artifacts+'/stopped.txt','stopped').then(()=>{});}};
      }}];`,
    );
    const result = await runCase("scenario", "file:///unused.html", directory, 10000, undefined, {
      module,
      name: "runner-check",
    });
    expect(result.exit).toBe(1);
    expect(result.timedOut).toBe(false);
    expect(await Bun.file(`${directory}/failure.json`).text()).toContain("registered failure");
    expect(await Bun.file(`${directory}/stopped.txt`).text()).toBe("stopped");
    expect(await Bun.file(`${directory}/registered.png`).exists()).toBe(true);
    await assertRemoved([`${directory}/fixture`, `${directory}/home`]);
  } finally {
    await rm(module, { force: true });
    await rm(directory, { recursive: true, force: true });
  }
}, 15000);

test("partial setup failure releases its listener and removes disposable fixture files", async () => {
  const directory = await mkdtemp("/tmp/opencode/partial-unit-");
  const module = "tools/testing/fixtures/partial-check.ts";
  await mkdir("tools/testing/fixtures", { recursive: true });
  try {
    await Bun.write(
      module,
      `export const scenarios=[{name:'partial-check',source:'src/components/button.browser.tsx',async setup(){const server=Bun.serve({hostname:'127.0.0.1',port:0,fetch:()=>new Response('owned')});console.log('owned-port:'+server.port);throw new Error('partial setup failure');}}];`,
    );
    const result = await runCase("scenario", "file:///unused.html", directory, 5000, undefined, {
      module,
      name: "partial-check",
    });
    expect(result.exit).toBe(1);
    expect(result.timedOut).toBe(false);
    expect(await Bun.file(`${directory}/failure.json`).text()).toContain("partial setup failure");
    const port = result.output.match(/owned-port:(\d+)/)?.[1];
    expect(port).toBeDefined();
    let refused = false;
    try {
      await fetch(`http://127.0.0.1:${port}`);
    } catch {
      refused = true;
    }
    expect(refused).toBe(true);
    await assertRemoved([`${directory}/fixture`]);
  } finally {
    await rm(module, { force: true });
    await rm(directory, { recursive: true, force: true });
  }
}, 10000);

import { expect, test } from "bun:test";
// Bun has no directory creation, temporary-directory or recursive removal API.
import { mkdir, mkdtemp, rm, lstat } from "node:fs/promises";
import { runCase } from "./browser";
import { z } from "zod";
import { createTlsFixture } from "@homescreen/server/testing/tls";

await mkdir("/tmp/opencode", { recursive: true });

test("the untrusted child requires an actual certificate-authority rejection", async () => {
  const directory = await mkdtemp("/tmp/opencode/child-untrusted-");
  const fixture = await createTlsFixture(`${directory}/tls`);
  try {
    const rejected = await runCase("untrusted", fixture.url, `${directory}/rejected`, 2000);
    if (rejected.exit !== 0) console.error(rejected.output);
    expect(rejected.timedOut).toBe(false);
    expect(rejected.exit).toBe(0);
    expect(rejected.output).toContain('"result":"passed"');
    await Bun.write(`${directory}/plain.html`, "<!doctype html><title>Not TLS</title>");
    const accepted = await runCase(
      "untrusted",
      Bun.pathToFileURL(`${directory}/plain.html`).href,
      `${directory}/accepted`,
      2000,
    );
    expect(accepted.timedOut).toBe(false);
    expect(accepted.exit).toBe(1);
    expect(await Bun.file(`${directory}/accepted/failure.json`).text()).toContain(
      "ERR_CERT_AUTHORITY_INVALID",
    );
  } finally {
    await fixture.stop();
    await rm(directory, { recursive: true, force: true });
  }
});

test("the browser child accepts genuine assertions and rejects console and page errors", async () => {
  const directory = await mkdtemp("/tmp/opencode/homescreen-browser-child-errors-");
  let passed = false;
  const module = "packages/tooling/src/testing/fixtures/child-errors.ts";
  await mkdir("packages/tooling/src/testing/fixtures", { recursive: true });
  try {
    await Bun.write(
      module,
      `import {expect} from 'bun:test';export const scenarios=[{name:'child-errors',source:'apps/tv/src/components/button.browser.tsx',async setup({fileUrl,home,directory}){
        expect(process.env.HOME).toBe(home);expect(process.env.XDG_CONFIG_HOME).toBe(home+'/config');expect(process.env.SHELL).toBeUndefined();
        expect(directory.endsWith('/fixture')).toBe(true);
        return {url:fileUrl,async run(view){expect(await view.evaluate('document.title')).toBe('Owned child');},stop(){}};
      }}];`,
    );
    const cases = [
      ["success", "", 0],
      ["console", "console.error('owned console failure')", 1],
      ["exception", "throw new Error('owned page failure')", 1],
    ] as const;
    const results = await Promise.allSettled(
      cases.map(async ([name, script]) => {
        await Bun.write(
          `${directory}/${name}.html`,
          `<!doctype html><title>Owned child</title><script>${script}</script>`,
        );
        return await runCase(
          "scenario",
          Bun.pathToFileURL(`${directory}/${name}.html`).href,
          `${directory}/${name}`,
          5000,
          undefined,
          { module, name: "child-errors" },
        );
      }),
    );
    for (const [index, result] of results.entries()) {
      if (result.status === "rejected") {
        const error: unknown = result.reason;
        throw error;
      }
      const current = cases[index];
      expect(current !== undefined).toBe(true);
      if (!current) continue;
      const [name, , exit] = current;
      expect(result.value.exit, result.value.output).toBe(exit);
      expect(result.value.timedOut).toBe(false);
      if (exit === 0) expect(result.value.output).toContain('"result":"passed"');
      else
        expect(
          await Bun.file(`${directory}/${name}/failure.json`).text(),
          result.value.output,
        ).toContain(name === "console" ? "owned console failure" : "Uncaught page exception");
    }
    const pending = await runCase(
      "timeout",
      Bun.pathToFileURL(`${directory}/success.html`).href,
      `${directory}/pending`,
      500,
    );
    expect(pending.timedOut, pending.output).toBe(true);
    expect(pending.timeoutPhase).toBe("running");
    expect(pending.exit).not.toBe(0);
    expect(await Bun.file(`${directory}/pending/pending.json`).exists()).toBe(true);
    await assertRemoved([`${directory}/pending/profile`, `${directory}/pending/home`]);
    passed = true;
  } finally {
    await rm(module, { force: true });
    if (passed) await rm(directory, { recursive: true, force: true });
    else console.error(`Browser child diagnostics retained in ${directory}`);
  }
}, 120000);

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
    const result = await runCase(
      "failure",
      Bun.pathToFileURL(`${directory}/index.html`).href,
      directory,
      5000,
    );
    if (process.env.__STRYKER_ACTIVE_MUTANT__) {
      expect(await Bun.file(`${directory}/mutation.json`).exists()).toBe(true);
      const delivery = z
        .object({ id: z.string(), source: z.string() })
        .parse(await Bun.file(`${directory}/mutation.json`).json());
      expect(delivery.id).toBe(process.env.__STRYKER_ACTIVE_MUTANT__);
      expect(delivery.source).toBe(`${process.cwd()}/packages/tooling/src/testing/browser-case.ts`);
      console.log(JSON.stringify({ mutantDelivery: delivery }));
    }
    expect(result.exit, result.output).toBe(1);
    expect(result.timedOut).toBe(false);
    expect(await Bun.file(`${directory}/failure.json`).text(), result.output).toContain(
      "injected failure",
    );
    expect(await Bun.file(`${directory}/failure.png`).exists()).toBe(true);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
}, 50000);

test("registered scenarios prepare isolated trust before launch and stop on browser failure", async () => {
  const directory = await mkdtemp("/tmp/opencode/registered-unit-");
  const module = "packages/tooling/src/testing/fixtures/runner-check.ts";
  await mkdir("packages/tooling/src/testing/fixtures", { recursive: true });
  try {
    await Bun.write(
      module,
      `import {expect} from 'bun:test';
      import {createTestCertificate} from '@homescreen/server/testing/tls';
      export const scenarios=[{name:'runner-check',source:'apps/tv/src/components/button.browser.tsx',async setup({directory,home,artifacts}) {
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
    expect(result.exit, result.output).toBe(1);
    expect(result.timedOut).toBe(false);
    expect(await Bun.file(`${directory}/failure.json`).text(), result.output).toContain(
      "registered failure",
    );
    expect(await Bun.file(`${directory}/stopped.txt`).text()).toBe("stopped");
    expect(await Bun.file(`${directory}/registered.png`).exists()).toBe(true);
    await assertRemoved([`${directory}/fixture`, `${directory}/home`]);
  } finally {
    await rm(module, { force: true });
    await rm(directory, { recursive: true, force: true });
  }
}, 50000);

test("partial setup failure releases its listener and removes disposable fixture files", async () => {
  const directory = await mkdtemp("/tmp/opencode/partial-unit-");
  const module = "packages/tooling/src/testing/fixtures/partial-check.ts";
  await mkdir("packages/tooling/src/testing/fixtures", { recursive: true });
  try {
    await Bun.write(
      module,
      `export const scenarios=[{name:'partial-check',source:'apps/tv/src/components/button.browser.tsx',async setup(){const server=Bun.serve({hostname:'127.0.0.1',port:0,fetch:()=>new Response('owned')});console.log('owned-port:'+server.port);throw new Error('partial setup failure');}}];`,
    );
    const result = await runCase("scenario", "file:///unused.html", directory, 5000, undefined, {
      module,
      name: "partial-check",
    });
    expect(result.exit, result.output).toBe(1);
    expect(result.timedOut).toBe(false);
    expect(await Bun.file(`${directory}/failure.json`).text(), result.output).toContain(
      "partial setup failure",
    );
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
}, 50000);

import { expect, test } from "bun:test";
// Bun has no directory creation, temporary-directory or recursive removal API.
import { mkdir, mkdtemp, rm, lstat } from "node:fs/promises";
import { runCase } from "./browser";
import { z } from "zod";
import { buildDesktop } from "../build/build";
import { createTlsFixture } from "./tls";

await mkdir("/tmp/opencode", { recursive: true });

test("the browser child executes product, control, router and isolated TLS assertions", async () => {
  const directory = await mkdtemp("/tmp/opencode/child-contract-");
  let fixture: Awaited<ReturnType<typeof createTlsFixture>> | undefined;
  try {
    await buildDesktop(`${directory}/product`);
    for (const [name, source] of [
      ["button", "src/components/button.browser.tsx"],
      ["compatibility", "src/App.browser.tsx"],
    ] as const) {
      const build = await Bun.build({
        entrypoints: [source],
        outdir: `${directory}/${name}`,
        target: "browser",
        format: "iife",
        jsx: { runtime: "automatic", importSource: "preact" },
        env: "disable",
        define: { "process.env.NODE_ENV": '"production"' },
        naming: "main.js",
      });
      expect(build.success).toBe(true);
      await Bun.write(`${directory}/${name}/index.html`, Bun.file("index.html"));
      await Bun.write(
        `${directory}/${name}/styles.css`,
        Bun.file(`${directory}/product/styles.css`),
      );
    }
    fixture = await createTlsFixture(`${directory}/tls`);
    const cases = [
      ["product", "product", ""],
      ["product", "product", "?route=%2Fsettings"],
      ["product", "product", "?route=%2Fmissing"],
      ["button", "button", ""],
      ["compatibility", "compatibility", ""],
    ] as const;
    const results = await Promise.allSettled(
      cases.map(([kind, page, suffix], index) =>
        runCase(
          kind,
          Bun.pathToFileURL(`${directory}/${page}/index.html`).href + suffix,
          `${directory}/case-${index}`,
        ),
      ),
    );
    for (const result of results) {
      expect(result.status).toBe("fulfilled");
      if (result.status === "fulfilled") {
        expect(result.value.exit, result.value.output).toBe(0);
        expect(result.value.timedOut).toBe(false);
        expect(result.value.output).toContain('"result":"passed"');
      }
    }
    for (const kind of ["storage-write", "storage-read", "untrusted"]) {
      let result: Awaited<ReturnType<typeof runCase>> | undefined;
      try {
        result = await runCase(
          kind,
          fixture.url,
          `${directory}/${kind}`,
          15000,
          kind === "untrusted" ? undefined : fixture.home,
        );
      } catch (error) {
        expect(error).toBeUndefined();
      }
      expect(result?.exit, result?.output).toBe(0);
      expect(result?.timedOut).toBe(false);
    }
  } finally {
    await fixture?.stop();
    await rm(directory, { recursive: true, force: true });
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
}, 50000);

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
}, 50000);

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
}, 50000);

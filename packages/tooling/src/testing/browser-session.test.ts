import { expect, test } from "bun:test";
// Bun has no temporary-directory creation, chmod or recursive removal API.
import { mkdir, mkdtemp, rm, chmod } from "node:fs/promises";
import { z } from "zod";
import { runIsolated } from "./process";

const modes = ["success", "console", "page", "assertion", "trust", "partial", "timeout"] as const;
await mkdir("/tmp/opencode", { recursive: true });

async function sessionCase(mode: (typeof modes)[number]) {
  const directory = await mkdtemp("/tmp/opencode/native-session-");
  const runtime = await mkdtemp("/tmp/opencode/ns-");
  const home = `${directory}/home`;
  await mkdir(home);
  const processList = Bun.which("ps");
  if (!processList) throw new Error("Native session checks require ps");
  await mkdir(`${directory}/commands`);
  await Bun.write(
    `${directory}/commands/ps`,
    `#!/bin/sh
if [ "$1" = "-eo" ] && [ "$2" = "pid=,pgid=" ]; then
  '${processList.replaceAll("'", "'\\''")}' "$@" | while read -r pid group; do printf '  %s \\t   %s  \\n' "$pid" "$group"; done
else
  exec '${processList.replaceAll("'", "'\\''")}' "$@"
fi
`,
  );
  await chmod(`${directory}/commands/ps`, 0o700);
  await Bun.write(
    `${runtime}/dbus.conf`,
    `<busconfig><type>session</type><listen>unix:path=${runtime}/bus</listen><auth>EXTERNAL</auth><policy context="default"><allow user="*"/><allow own="*"/><allow send_destination="*"/><allow receive_sender="*"/></policy></busconfig>`,
  );
  const readyFile = `${directory}/ready.json`;
  const source = `${import.meta.dir}/browser-session.ts`;
  const script = `
    import {expect} from 'bun:test';
    import {runBrowserSession} from ${JSON.stringify(source)};
    import {createTestCertificate} from ${JSON.stringify(Bun.fileURLToPath(import.meta.resolve("@homescreen/server/testing/tls")))};
    const directory=${JSON.stringify(directory)},mode=${JSON.stringify(mode)};
    const fileUrl=${JSON.stringify(Bun.pathToFileURL(`${directory}/https:/index.html`).href)};
    let ownedBrowser;
    await runBrowserSession({kind:mode,url:fileUrl,directory,source:${JSON.stringify(source)},
      async prepare(){
        expect(process.env.HOME).toBe(directory+'/home');expect(process.env.XDG_CONFIG_HOME).toBe(directory+'/home/config');expect(process.env.SHELL).toBeUndefined();
        if(mode==='partial'){const server=Bun.serve({hostname:'127.0.0.1',port:0,fetch:()=>new Response('owned')});console.log('owned-port:'+server.port);throw new Error('partial setup failure');}
        if(mode!=='trust')return;
        const certificate=await createTestCertificate(directory+'/tls',process.env.HOME);
        const server=Bun.serve({hostname:'127.0.0.1',port:0,tls:certificate.tls,fetch:()=>new Response('<!doctype html><title>Trusted session</title>',{headers:{'Content-Type':'text/html'}})});
        return {url:server.url.href,async run(view){expect(await view.evaluate('document.title')).toBe('Trusted session');},async stop(){server.stop(true);await Bun.write(directory+'/stopped.txt','stopped');}};
      },
      async run(context,prepared){
        await context.view.navigate(context.url);await context.recordStage('navigated');await context.waitFor("document.readyState==='complete'");
        if(mode==='success'){
          const scan=Bun.spawnSync(['ps','-eo','pid=,ppid=,comm='],{stdout:'pipe',stderr:'pipe'});
          expect(scan.exitCode).toBe(0);
          const browsers=scan.stdout.toString().trim().split('\\n').map(row=>row.trim().split(/\\s+/)).filter(([,parent,name])=>Number(parent)===process.pid&&/chrome|chromium/.test(name??''));
         expect(browsers.length).toBe(1);ownedBrowser=Number(browsers[0][0]);
         await Bun.write(directory+'/browser-owned-pid.txt',String(ownedBrowser));
         const readiness=await Bun.file(process.env.HOMESCREEN_BROWSER_READY_FILE).json();
         expect(readiness.pid).toBe(process.pid);expect(typeof readiness.at).toBe('number');
         const ownGroup=Bun.spawnSync(['ps','-o','pgid=','-p',String(process.pid)],{stdout:'pipe',stderr:'pipe'});
         expect(ownGroup.exitCode).toBe(0);
         const members=(await Bun.file(directory+'/processes.json').json()).processInfo;
         let liveMembers=0;
         for(const {id} of members){
           expect(Number.isSafeInteger(id)&&id>1).toBe(true);
           expect(id).not.toBe(process.pid);
           const group=Bun.spawnSync(['ps','-o','pgid=','-p',String(id)],{stdout:'pipe',stderr:'pipe'});
           if(group.exitCode===1)continue;
           expect(group.exitCode).toBe(0);expect(group.stdout.toString().trim()).toBe(ownGroup.stdout.toString().trim());
           liveMembers++;
         }
         expect(liveMembers).toBeGreaterThan(1);
         await context.view.evaluate("setTimeout(()=>{const ready=document.createElement('p');ready.id='ready';ready.textContent='Ready';document.body.append(ready)},250)");
         await context.waitFor("document.getElementById('ready')?.textContent==='Ready'");
         expect(await context.view.evaluate("document.getElementById('ready')?.textContent")).toBe('Ready');
         expect(context.requests).toEqual([]);
         const wire=Bun.serve({hostname:'127.0.0.1',port:0,fetch:()=>new Response('owned wire',{headers:{'Access-Control-Allow-Origin':'*'}})});
         try{
           const address=wire.url.href+'session';
           expect(await context.view.evaluate('fetch('+JSON.stringify(address)+').then(response=>response.text())')).toBe('owned wire');
           expect(context.requests).toEqual([address]);
         }finally{wire.stop(true);}
        }
        if(prepared){await prepared.run(context.view);throw new Error('trusted callback failure');}
        if(mode==='timeout'){await Bun.write(directory+'/pending.json','pending');await context.view.evaluate('new Promise(()=>{})');}
        if(mode==='assertion')expect(await context.view.evaluate('document.title')).toBe('Expected assertion failure');
        else expect(await context.view.evaluate('document.title')).toBe('Owned session');
      }
    });
    if(mode==='success'){
      expect(ownedBrowser>1).toBe(true);
      async function browserAlive(){
        try{return !/\\) Z /.test(await Bun.file('/proc/'+ownedBrowser+'/stat').text());}
        catch(error){if(error instanceof Error&&error.code==='ENOENT')return false;throw error;}
      }
      for(let attempt=0;attempt<25&&await browserAlive();attempt++)await Bun.sleep(10);
      expect(await browserAlive()).toBe(false);
      await Bun.write(directory+'/browser-closed.txt','closed before driver exit');
    }
  `;
  const pageScript =
    mode === "console"
      ? "console.error('owned','console failure')"
      : mode === "page"
        ? "throw new Error('owned page failure')"
        : "console.log('owned informational message')";
  await Bun.write(
    `${directory}/https:/index.html`,
    `<!doctype html><title>Owned session</title><script>${pageScript}</script>`,
  );
  await Bun.write(`${directory}/driver.ts`, script);
  const started = performance.now();
  let passed = false;
  try {
    const result = await runIsolated(
      [
        "dbus-run-session",
        `--config-file=${runtime}/dbus.conf`,
        "--",
        process.execPath,
        `${directory}/driver.ts`,
      ],
      mode === "timeout" ? 500 : 2000,
      {
        PATH: `${directory}/commands:${process.env.PATH ?? ""}`,
        ...(process.env.BUN_CHROME_PATH ? { BUN_CHROME_PATH: process.env.BUN_CHROME_PATH } : {}),
        HOME: home,
        XDG_CONFIG_HOME: `${home}/config`,
        XDG_CACHE_HOME: `${home}/cache`,
        XDG_DATA_HOME: `${home}/.local/share`,
        TMPDIR: runtime,
        HOMESCREEN_BROWSER_READY_FILE: readyFile,
        ...(process.env.__STRYKER_ACTIVE_MUTANT__
          ? { __STRYKER_ACTIVE_MUTANT__: process.env.__STRYKER_ACTIVE_MUTANT__ }
          : {}),
      },
      { deadline: 2500, readyFile },
    );
    await Bun.write(`${directory}/result.json`, JSON.stringify(result, null, 2));
    await Bun.write(`${directory}/process.log`, result.output);
    console.log(JSON.stringify({ sessionCase: mode, elapsed: performance.now() - started }));
    await checkSessionResult(mode, directory, source, result);
    passed = true;
  } finally {
    for (const path of [home, `${directory}/profile`, `${directory}/tls`, runtime])
      await rm(path, { recursive: true, force: true });
    if (passed) await rm(directory, { recursive: true, force: true });
    else console.error(`Native session diagnostics retained in ${directory}`);
  }
}

async function artifact(directory: string, name: string) {
  const file = Bun.file(`${directory}/${name}`);
  expect(await file.exists()).toBe(true);
  return file;
}

async function checkSessionResult(
  mode: (typeof modes)[number],
  directory: string,
  source: string,
  result: Awaited<ReturnType<typeof runIsolated>>,
) {
  if (result.timedOut && mode !== "timeout")
    console.error("error: Owned native session exceeded its hard deadline");
  if (mode === "timeout") {
    expect(result.timedOut, result.output).toBe(true);
    expect(result.timeoutPhase).toBe("running");
    expect(await (await artifact(directory, "pending.json")).text()).toBe("pending");
    expect(result.exit).not.toBe(0);
    return;
  }
  if (result.exit !== (mode === "success" ? 0 : 1)) console.error(result.output);
  expect(result.timedOut).toBe(false);
  expect(result.exit).toBe(mode === "success" ? 0 : 1);
  if (mode === "success") {
    expect(result.output).toContain('"result":"passed"');
    expect(await (await artifact(directory, "browser-closed.txt")).text()).toBe(
      "closed before driver exit",
    );
    await checkStages(directory);
    expect(await (await artifact(directory, "browser.json")).text()).toContain("HeadlessChrome");
    expect(await (await artifact(directory, "browser.json")).text()).toContain(
      `--user-data-dir=${directory}/profile`,
    );
    const groups = z
      .object({ processInfo: z.array(z.object({ id: z.number() })) })
      .parse(await (await artifact(directory, "processes.json")).json());
    expect(groups.processInfo.length).toBeGreaterThan(1);
    if (process.env.__STRYKER_ACTIVE_MUTANT__) {
      const delivery = z
        .object({ id: z.string(), sessionSource: z.string() })
        .parse(await (await artifact(directory, "mutation.json")).json());
      expect(delivery).toEqual({
        id: process.env.__STRYKER_ACTIVE_MUTANT__,
        sessionSource: source,
      });
      console.log(JSON.stringify({ mutantDelivery: delivery }));
    }
  } else {
    const expected = {
      console: "owned console failure",
      page: "Uncaught page exception",
      assertion: "Expected assertion failure",
      trust: "trusted callback failure",
      partial: "partial setup failure",
    }[mode];
    expect(await (await artifact(directory, "failure.json")).text(), result.output).toContain(
      expected,
    );
    if (mode !== "partial") expect(await Bun.file(`${directory}/failure.png`).exists()).toBe(true);
  }
  if (mode === "trust")
    expect(await (await artifact(directory, "stopped.txt")).text()).toBe("stopped");
  if (mode === "partial") {
    const port = result.output.match(/owned-port:(\d+)/)?.[1];
    expect(port).toBeDefined();
    let refused = false;
    try {
      await fetch(`http://127.0.0.1:${port}`);
    } catch {
      refused = true;
    }
    expect(refused).toBe(true);
  }
}

async function checkStages(directory: string) {
  const result = z
    .array(z.object({ name: z.string() }))
    .safeParse(await (await artifact(directory, "stage.json")).json());
  expect(result.success).toBe(true);
  if (!result.success) throw result.error;
  expect(result.data.map(({ name }) => name)).toEqual([
    "setup",
    "browser-created",
    "browser-ready",
    "navigated",
    "assertions-complete",
    "cleanup",
  ]);
}

for (const mode of modes) {
  test(`native session ${mode} preserves diagnostics and owned cleanup`, async () => {
    await sessionCase(mode);
  });
}

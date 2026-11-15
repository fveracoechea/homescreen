import { expect, test } from "bun:test";
// Bun has no directory lifecycle or chmod API for these independent test collaborators.
import { mkdir, mkdtemp, rm, chmod } from "node:fs/promises";
// Bun has no synchronous file read API.
import { readFileSync } from "node:fs";
import { runIsolated } from "./process";

await mkdir("/tmp/opencode", { recursive: true });

function removeOwnedProcess(marker: string) {
  try {
    const pid = Number(readFileSync(marker, "utf8"));
    if (!Number.isSafeInteger(pid) || pid <= 1) return;
    try {
      process.kill(-pid, "SIGKILL");
    } catch {
      try {
        process.kill(pid, "SIGKILL");
      } catch {
        /* The owned process may already have exited. */
      }
    }
  } catch {
    /* A spawn failure may occur before the child writes its marker. */
  }
}

async function runOwned(
  script: string,
  deadline: number,
  startupDeadline?: number,
  inspect?: (result: Awaited<ReturnType<typeof runIsolated>>) => Promise<void>,
) {
  const directory = await mkdtemp("/tmp/opencode/homescreen-process-test-");
  const marker = `${directory}/pid`;
  function cleanup() {
    removeOwnedProcess(`${marker}.child`);
    removeOwnedProcess(marker);
  }
  // Mutating the production watchdog must not disable test-owned cleanup.
  const watchdog = setTimeout(cleanup, 1000);
  try {
    const result = await runIsolated(
      [
        process.execPath,
        "-e",
        `try{await Bun.write(process.env.OWNED_TEST_PID_FILE,String(process.pid));${script}}catch{console.log('Owned fixture failed');process.exit(91)}`,
      ],
      deadline,
      {
        ...process.env,
        OWNED_TEST_PID_FILE: marker,
        OWNED_TEST_READY_FILE: `${directory}/ready`,
      },
      startupDeadline === undefined
        ? undefined
        : { deadline: startupDeadline, readyFile: `${directory}/ready` },
    );
    expect(result !== undefined).toBe(true);
    await inspect?.(result);
    return result;
  } finally {
    clearTimeout(watchdog);
    cleanup();
    await rm(directory, { recursive: true, force: true });
  }
}

test("startup readiness has an independent bound before the work deadline starts", async () => {
  const completed = await runOwned(
    "await Bun.sleep(100);await Bun.write(process.env.OWNED_TEST_READY_FILE,'ready');await Bun.sleep(80)",
    100,
    500,
  );
  expect(completed.exit).toBe(0);
  expect(completed.timedOut).toBe(false);
  expect(completed.timeoutPhase).toBeNull();
  const beforeStartup = performance.now();
  const startup = await runOwned("setInterval(()=>{},1000)", 100, 50);
  expect(performance.now() - beforeStartup).toBeLessThan(700);
  expect(startup.timedOut).toBe(true);
  expect(startup.timeoutPhase).toBe("startup");
  const beforeWork = performance.now();
  const work = await runOwned(
    "await Bun.write(process.env.OWNED_TEST_READY_FILE,'ready');setInterval(()=>{},1000)",
    50,
    500,
  );
  expect(work.timedOut).toBe(true);
  expect(work.timeoutPhase).toBe("running");
  expect(performance.now() - beforeWork).toBeLessThan(700);
});

test("readiness filesystem errors reject and release the owned child", async () => {
  const directory = await mkdtemp("/tmp/opencode/process-readiness-error-");
  const marker = `${directory}/pid`;
  const watchdog = setTimeout(() => removeOwnedProcess(marker), 1000);
  try {
    let rejection: unknown;
    const started = performance.now();
    try {
      await runIsolated(
        [
          process.execPath,
          "-e",
          "await Bun.write(process.env.OWNED_TEST_PID_FILE,String(process.pid));setInterval(()=>{},1000)",
        ],
        100,
        { ...process.env, OWNED_TEST_PID_FILE: marker },
        { deadline: 1500, readyFile: `${directory}/invalid\0path` },
      );
    } catch (error) {
      rejection = error;
    }
    expect(rejection).toBeInstanceOf(TypeError);
    expect(String(rejection)).toContain("without null bytes");
    expect(performance.now() - started).toBeLessThan(700);
  } finally {
    clearTimeout(watchdog);
    removeOwnedProcess(marker);
    await rm(directory, { recursive: true, force: true });
  }
});

test("readiness cancels its startup timer before a longer running phase", async () => {
  const result = await runOwned(
    "await Bun.write(process.env.OWNED_TEST_READY_FILE,'ready');await Bun.sleep(250);console.log('finished')",
    500,
    100,
  );
  expect(result.exit).toBe(0);
  expect(result.timedOut).toBe(false);
  expect(result.output).toBe("finished\n");
});

test("child completion stops the readiness observer and leaves no startup timer alive", async () => {
  const directory = await mkdtemp("/tmp/opencode/process-controller-");
  const marker = `${directory}/pid`;
  const script = `const {runIsolated}=await import(${JSON.stringify(`${import.meta.dir}/process.ts`)});try{await runIsolated([process.execPath,'-e',"await Bun.write(process.env.OWNED_TEST_PID_FILE,String(process.pid));console.log('finished')"],1000,process.env,{deadline:1000,readyFile:process.env.OWNED_TEST_READY_FILE});}catch(error){if(!(error instanceof Error)||error.message!=='Child exited before startup readiness')throw error;console.log('readiness rejected');}`;
  const started = performance.now();
  const child = Bun.spawn([process.execPath, "-e", script], {
    env: {
      ...process.env,
      OWNED_TEST_PID_FILE: marker,
      OWNED_TEST_READY_FILE: `${directory}/ready`,
    },
    detached: true,
    stdout: "pipe",
    stderr: "pipe",
    timeout: 2000,
    killSignal: "SIGKILL",
  });
  try {
    const [code, output, errors] = await Promise.all([
      child.exited,
      new Response(child.stdout).text(),
      new Response(child.stderr).text(),
    ]);
    if (child.signalCode)
      console.error("error: Owned readiness controller exceeded its hard deadline");
    expect(code, errors).toBe(0);
    expect(output).toBe("readiness rejected\n");
    expect(performance.now() - started).toBeLessThan(700);
  } finally {
    try {
      process.kill(-child.pid, "SIGKILL");
    } catch {
      /* The owned controller already exited. */
    }
    removeOwnedProcess(marker);
    await rm(directory, { recursive: true, force: true });
  }
});

async function readinessController(mode: "sleep" | "metadata" | "latched") {
  const directory = await mkdtemp("/tmp/opencode/process-readiness-contract-");
  const marker = `${directory}/pid`;
  const script = `
    const mode=${JSON.stringify(mode)};
    const {runIsolated}=await import(${JSON.stringify(`${import.meta.dir}/process.ts`)});
    const ready=process.env.OWNED_TEST_READY_FILE;
    const releaseFile=process.env.OWNED_TEST_RELEASE_FILE;
    const file=Bun.file.bind(Bun),sleep=Bun.sleep.bind(Bun),kill=process.kill.bind(process),timer=globalThis.setTimeout;
    let reads=0,release;
    function releaseChild(){return Bun.write(releaseFile,'released').catch(error=>{console.error(error);process.exitCode=1;});}
    Bun.file=(path,options)=>{
      const result=file(path,options);
      if(path===ready){
        reads+=1;
        if(mode==='metadata')Object.defineProperty(result,'exists',{value:()=>new Promise(resolve=>{release=resolve;void releaseChild();})});
      }
      return result;
    };
    if(mode==='sleep')Bun.sleep=ms=>ms===10?new Promise(resolve=>{release=resolve;void releaseChild();}):sleep(ms);
    if(mode==='latched')globalThis.setTimeout=(callback,ms,...args)=>{
      if(ms===400)void releaseChild();
      return timer(callback,ms,...args);
    };
    let fallback;
    function finishRead(){clearTimeout(fallback);release?.(mode==='metadata');}
    process.kill=(pid,signal)=>{try{return kill(pid,signal);}finally{if(pid<0&&signal==='SIGKILL')finishRead();}};
    fallback=timer(finishRead,1000);
    const childScript="await Bun.write(process.env.OWNED_TEST_PID_FILE,String(process.pid));if(process.env.OWNED_TEST_MODE==='latched')await Bun.write(process.env.OWNED_TEST_READY_FILE,'ready');while(!await Bun.file(process.env.OWNED_TEST_RELEASE_FILE).exists())await Bun.sleep(1);if(process.env.OWNED_TEST_MODE==='latched')await Bun.file(process.env.OWNED_TEST_READY_FILE).delete();process.exit(process.env.OWNED_TEST_MODE==='latched'?0:7)";
    try{
      const result=await runIsolated([process.execPath,'-e',childScript],mode==='latched'?400:1000,process.env,{deadline:1000,readyFile:ready});
      console.log(JSON.stringify({kind:'completed',exit:result.exit,reads}));
    }catch(error){
      if(!(error instanceof Error)||error.name!=='Error'||error.message!=='Child exited before startup readiness')throw error;
      console.log(JSON.stringify({kind:'not-ready'}));
    }
  `;
  const started = performance.now();
  const child = Bun.spawn([process.execPath, "-e", script], {
    env: {
      ...process.env,
      OWNED_TEST_MODE: mode,
      OWNED_TEST_PID_FILE: marker,
      OWNED_TEST_READY_FILE: `${directory}/ready`,
      OWNED_TEST_RELEASE_FILE: `${directory}/release`,
    },
    detached: true,
    stdout: "pipe",
    stderr: "pipe",
    timeout: 2200,
    killSignal: "SIGKILL",
  });
  try {
    const [code, output, errors] = await Promise.all([
      child.exited,
      new Response(child.stdout).text(),
      new Response(child.stderr).text(),
    ]);
    if (child.signalCode)
      console.error("error: Owned observer controller exceeded its hard deadline");
    expect(code, errors).toBe(0);
    const result: unknown = JSON.parse(output);
    return { result, elapsed: performance.now() - started };
  } finally {
    try {
      process.kill(-child.pid, "SIGKILL");
    } catch {
      /* The owned controller already exited. */
    }
    removeOwnedProcess(marker);
    await rm(directory, { recursive: true, force: true });
  }
}

test("a sleeping readiness observer performs no metadata reads after command completion", async () => {
  const observed = await readinessController("sleep");
  expect(observed.result).toEqual({ kind: "completed", exit: 7, reads: 1 });
  expect(observed.elapsed).toBeLessThan(700);
});

test("a late readiness metadata response cannot rearm a timer after command completion", async () => {
  const observed = await readinessController("metadata");
  expect(observed.result).toEqual({ kind: "completed", exit: 7, reads: 1 });
  expect(observed.elapsed).toBeLessThan(700);
});

test("observed readiness stays latched after the child removes its signal file", async () => {
  const observed = await readinessController("latched");
  expect(observed.result).toMatchObject({ kind: "completed", exit: 0 });
  expect(observed.elapsed).toBeLessThan(700);
});

test("startup configuration and missing readiness fail rather than reporting an empty success", async () => {
  for (const [startup, message] of [
    [0, "Invalid startup deadline"],
    [-1, "Invalid startup deadline"],
    [0.5, "Invalid startup deadline"],
    [NaN, "Invalid startup deadline"],
    [Infinity, "Invalid startup deadline"],
    [30001, "Invalid startup deadline"],
    [500, "Child exited before startup readiness"],
  ] as const) {
    let failure: unknown;
    try {
      await runOwned("console.log('unready')", 100, startup);
    } catch (error) {
      failure = error;
    }
    expect(failure).toBeInstanceOf(Error);
    expect(String(failure)).toContain(message);
  }
});

test("isolated commands preserve failures and bound timeouts", async () => {
  const success = await runOwned("console.log('done')", 1000);
  expect(success.exit).toBe(0);
  expect(success.output).toBe("done\n");
  expect(success.timedOut).toBe(false);
  expect(success.timeoutPhase).toBeNull();
  expect(Number.isInteger(success.pid)).toBe(true);
  expect(success.pid).toBeGreaterThan(1);
  expect(success.pid).not.toBe(process.pid);
  const failure = await runOwned("console.error('diagnostic');process.exit(7)", 1000);
  expect(failure.exit).toBe(7);
  expect(failure.output).toContain("diagnostic");
  expect(failure.timedOut).toBe(false);
  expect(failure.timeoutPhase).toBeNull();
  const timeout = await runOwned("setInterval(()=>{},1000)", 50);
  expect(timeout.timedOut).toBe(true);
  expect(timeout.exit).not.toBe(0);
  expect(timeout.timeoutPhase).toBe("running");
});

test("an orphaned descendant cannot keep a listener after its parent's failure", async () => {
  await runOwned(
    "Bun.spawn([process.execPath,'-e',\"await Bun.write(process.env.OWNED_TEST_PID_FILE+'.child',String(process.pid));const s=Bun.serve({hostname:'127.0.0.1',port:0,fetch:()=>new Response('owned')});console.log(s.port);setInterval(()=>{},1000)\"],{stdout:'inherit',stderr:'inherit'});setTimeout(()=>process.exit(7),30)",
    200,
    undefined,
    async (result) => {
      expect(result.timedOut).toBe(true);
      await expectListenerClosed(result.output);
    },
  );
});

async function expectListenerClosed(output: string) {
  const port = Number(output.trim());
  expect(port > 0).toBe(true);
  let refused = false;
  try {
    await fetch(`http://127.0.0.1:${port}`);
  } catch {
    refused = true;
  }
  expect(refused).toBe(true);
}

test("successful parent exit also closes its descendant's listener before returning", async () => {
  await runOwned(
    "Bun.spawn([process.execPath,'-e',\"await Bun.write(process.env.OWNED_TEST_PID_FILE+'.child',String(process.pid));const s=Bun.serve({hostname:'127.0.0.1',port:0,fetch:()=>new Response('owned')});await Bun.write(process.env.OWNED_TEST_READY_FILE,String(s.port));setInterval(()=>{},1000)\"],{stdout:'ignore',stderr:'ignore'});while(!await Bun.file(process.env.OWNED_TEST_READY_FILE).exists())await Bun.sleep(5);console.log(await Bun.file(process.env.OWNED_TEST_READY_FILE).text());process.exit(0)",
    1000,
    undefined,
    async (result) => {
      expect(result.exit).toBe(0);
      expect(result.timedOut).toBe(false);
      await expectListenerClosed(result.output);
    },
  );
});

test("the maximum startup bound accepts readiness and preserves command diagnostics", async () => {
  const result = await runOwned(
    "await Bun.write(process.env.OWNED_TEST_READY_FILE,'ready');console.log('stdout');console.error('stderr');process.exit(7)",
    1000,
    30000,
  );
  expect(result.exit).toBe(7);
  expect(result.output).toBe("stdout\nstderr\n");
  expect(result.timedOut).toBe(false);
  expect(result.timeoutPhase).toBeNull();
});

test("a failed command before readiness preserves its failure instead of becoming a startup error", async () => {
  const result = await runOwned("console.error('startup failed');process.exit(7)", 100, 500);
  expect(result.exit).toBe(7);
  expect(result.output).toBe("startup failed\n");
  expect(result.timedOut).toBe(false);
  expect(result.timeoutPhase).toBeNull();
});

async function verifyCommand(ps: string, atDeadline = false) {
  const directory = await mkdtemp("/tmp/opencode/process-wire-");
  let passed = false;
  try {
    await Bun.write(
      `${directory}/ps`,
      `#!/bin/sh\necho invoked >> "$OWNED_TEST_PID_FILE.trace"\n${ps}`,
    );
    await chmod(`${directory}/ps`, 0o700);
    const script = `const {runIsolated}=await import(${JSON.stringify(`${import.meta.dir}/process.ts`)});${atDeadline ? "let ticks=0;performance.now=()=>ticks++===0?0:1000;" : ""}try{const result=await runIsolated([process.execPath,'-e',"await Bun.write(process.env.OWNED_TEST_PID_FILE,String(process.pid));console.log('done')"],1000);console.log(JSON.stringify({exit:result.exit,output:result.output}));}catch(error){if(!(error instanceof Error)||!['Could not verify browser process cleanup','Browser process group survived cleanup'].includes(error.message))throw error;console.log(JSON.stringify({error:String(error)}));}`;
    const child = Bun.spawn([process.execPath, "-e", script], {
      env: {
        ...process.env,
        PATH: `${directory}:${process.env.PATH ?? ""}`,
        OWNED_TEST_PID_FILE: `${directory}/pid`,
      },
      stdout: "pipe",
      stderr: "pipe",
      detached: true,
      timeout: 6500,
      killSignal: "SIGKILL",
    });
    const outputs = Promise.all([
      new Response(child.stdout).text(),
      new Response(child.stderr).text(),
    ]);
    const code = await child.exited;
    try {
      process.kill(-child.pid, "SIGKILL");
    } catch {
      /* The owned group already exited. */
    }
    const [output, errors] = await outputs;
    await Bun.write(`${directory}/output.json`, JSON.stringify({ output, errors, code }));
    if (child.signalCode)
      console.error("error: Owned process-list collaborator exceeded its hard deadline");
    expect(code, errors).toBe(0);
    const result: unknown = JSON.parse(output);
    const trace = Bun.file(`${directory}/pid.trace`);
    const scans = (await trace.exists()) ? (await trace.text()).trim().split("\n").length : 0;
    passed = true;
    return { result, scans };
  } finally {
    if (passed) await rm(directory, { recursive: true, force: true });
    else console.error(`Process-list diagnostics retained in ${directory}`);
  }
}

test("cleanup verification fails closed when the process-list command fails or reports live descendants", async () => {
  for (const [ps, message] of [
    ["exit 7", "Could not verify browser process cleanup"],
    [
      'read pid < "$OWNED_TEST_PID_FILE"; printf "%s S\\n" "$pid"',
      "Browser process group survived cleanup",
    ],
  ] as const) {
    const observed = await verifyCommand(ps);
    // A starved process-list command must also fail closed under the same wall deadline.
    const failures: unknown[] = [
      { error: `Error: ${message}` },
      { error: "Error: Could not verify browser process cleanup" },
    ];
    expect(failures).toContainEqual(observed.result);
    expect(observed.scans).toBeGreaterThan(0);
  }
}, 9000);

test("cleanup verification waits for live descendants but accepts zombies and unrelated groups", async () => {
  const ps =
    'read pid < "$OWNED_TEST_PID_FILE"; if [ -f "$OWNED_TEST_PID_FILE.scanned" ]; then printf "%s Z\\n999999999 S\\n" "$pid"; else echo scanned > "$OWNED_TEST_PID_FILE.scanned"; printf "%s S\\n" "$pid"; fi';
  expect(await verifyCommand(ps)).toEqual({ result: { exit: 0, output: "done\n" }, scans: 2 });
});

test("an unrelated group cannot hide a live owned descendant in the same process scan", async () => {
  const observed = await verifyCommand(
    'read pid < "$OWNED_TEST_PID_FILE"; printf "   999999999 S\\n   %s S\\n" "$pid"',
  );
  expect(observed.result).toEqual({ error: "Error: Browser process group survived cleanup" });
  expect(observed.scans).toBe(10);
});

test("process scans accept indented rows, repeated whitespace and decorated zombie states", async () => {
  expect(
    await verifyCommand(
      'read pid < "$OWNED_TEST_PID_FILE"; printf "   %s\\t   Z+\\n999999999 R\\n" "$pid"',
    ),
  ).toEqual({ result: { exit: 0, output: "done\n" }, scans: 1 });
});

test("slow process scans respect the wall deadline before exhausting ten attempts", async () => {
  const observed = await verifyCommand(
    'read pid < "$OWNED_TEST_PID_FILE"; sleep 0.3; printf "%s S\\n" "$pid"',
  );
  expect(observed.result).toEqual({ error: "Error: Browser process group survived cleanup" });
  expect(observed.scans).toBeLessThan(10);
  expect(observed.scans).toBeGreaterThan(1);
}, 5000);

test("a process scan at the exact wall deadline cannot start another attempt", async () => {
  const observed = await verifyCommand(
    'read pid < "$OWNED_TEST_PID_FILE"; printf "%s S\\n" "$pid"',
    true,
  );
  expect(observed).toEqual({
    result: { error: "Error: Browser process group survived cleanup" },
    scans: 1,
  });
});

test("an owned process row without a state fails closed rather than assuming cleanup", async () => {
  const observed = await verifyCommand('read pid < "$OWNED_TEST_PID_FILE"; printf "%s\\n" "$pid"');
  expect(observed.result).toEqual({ error: "Error: Browser process group survived cleanup" });
  expect(observed.scans).toBe(10);
});

test("a stalled process-list command cannot evade its watchdog by ignoring termination", async () => {
  const observed = await verifyCommand("trap '' TERM; sleep 1.8; exit 0");
  expect(observed.result).toEqual({ error: "Error: Could not verify browser process cleanup" });
  expect(observed.scans).toBe(1);
});

test("unsupported process platforms fail before creating an isolated command", async () => {
  const platform = Object.getOwnPropertyDescriptor(process, "platform");
  if (!platform) throw new Error("The test requires a platform descriptor");
  Object.defineProperty(process, "platform", { value: "darwin", configurable: true });
  try {
    let failure: unknown;
    try {
      await runOwned("console.log('not supported')", 1000);
    } catch (error) {
      failure = error;
    }
    expect(String(failure)).toContain(
      "Browser process cleanup currently requires Linux process groups",
    );
  } finally {
    Object.defineProperty(process, "platform", platform);
  }
});

test("process-group kill handles only genuine missing-process errors and propagates other failures", async () => {
  const kill = process.kill.bind(process);
  for (const failure of [
    Object.assign(new Error("owned permission denial"), { code: "EPERM" }),
    { code: "ESRCH" },
    Object.assign(new Error("owned missing process"), { code: "ESRCH" }),
  ]) {
    let calls = 0;
    process.kill = (pid, signal) => {
      if (pid < 0 && signal === "SIGKILL") {
        calls += 1;
        throw failure;
      }
      return kill(pid, signal);
    };
    try {
      let rejection: unknown;
      try {
        await runOwned("console.log('done')", 1000);
      } catch (error) {
        rejection = error;
      }
      expect(calls).toBeGreaterThan(0);
      const missing = failure instanceof Error && failure.message === "owned missing process";
      expect(rejection === (missing ? undefined : failure)).toBe(true);
    } finally {
      process.kill = kill;
    }
  }
});

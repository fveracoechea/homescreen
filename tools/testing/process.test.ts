import { expect, test } from "bun:test";
// Bun has no directory lifecycle or synchronous read API for this independent test watchdog.
import { mkdir, mkdtemp, rm } from "node:fs/promises";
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

async function runOwned(script: string, deadline: number) {
  const directory = await mkdtemp("/tmp/opencode/homescreen-process-test-");
  const marker = `${directory}/pid`;
  function cleanup() {
    removeOwnedProcess(`${marker}.child`);
    removeOwnedProcess(marker);
  }
  // Mutating the production watchdog must not disable test-owned cleanup.
  const watchdog = setTimeout(cleanup, 700);
  try {
    return await runIsolated(
      [
        process.execPath,
        "-e",
        `await Bun.write(process.env.OWNED_TEST_PID_FILE,String(process.pid));${script}`,
      ],
      deadline,
      { ...process.env, OWNED_TEST_PID_FILE: marker },
    );
  } finally {
    clearTimeout(watchdog);
    cleanup();
    await rm(directory, { recursive: true, force: true });
  }
}

test("isolated commands preserve failures and bound timeouts", async () => {
  const success = await runOwned("console.log('done')", 1000);
  expect(success.exit).toBe(0);
  expect(success.output).toContain("done");
  expect(success.timedOut).toBe(false);
  expect(Number.isInteger(success.pid)).toBe(true);
  const failure = await runOwned("console.error('diagnostic');process.exit(7)", 1000);
  expect(failure.exit).toBe(7);
  expect(failure.output).toContain("diagnostic");
  const timeout = await runOwned("setInterval(()=>{},1000)", 50);
  expect(timeout.timedOut).toBe(true);
  expect(timeout.exit).not.toBe(0);
});

test("an orphaned descendant cannot keep a listener after its parent's failure", async () => {
  const result = await runOwned(
    "Bun.spawn([process.execPath,'-e',\"await Bun.write(process.env.OWNED_TEST_PID_FILE+'.child',String(process.pid));const s=Bun.serve({hostname:'127.0.0.1',port:0,fetch:()=>new Response('owned')});console.log(s.port);setInterval(()=>{},1000)\"],{stdout:'inherit',stderr:'inherit'});setTimeout(()=>process.exit(7),30)",
    200,
  );
  expect(result.timedOut).toBe(true);
  const port = Number(result.output.trim());
  expect(port > 0).toBe(true);
  let refused = false;
  try {
    await fetch(`http://127.0.0.1:${port}`);
  } catch {
    refused = true;
  }
  expect(refused).toBe(true);
});

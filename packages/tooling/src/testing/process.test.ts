import { expect, test } from "bun:test";
import { mkdtemp, rm } from "node:fs/promises";
import { runIsolated } from "./process";

test("captures both streams and the exit status on normal completion", async () => {
  const result = await runIsolated({
    command: ["sh", "-c", "head -c 131072 /dev/zero | tr '\\000' x >&2; printf stdout"],
    deadline: 1000,
  });

  expect(result).toMatchObject({
    exit: 0,
    timedOut: false,
    timeoutPhase: null,
  });
  expect(result.output.slice(0, 7)).toBe("stdoutx");
  expect(result.output.length).toBe(131078);
});

test("reports an early exit before readiness without waiting on an inherited pipe", async () => {
  const directory = await mkdtemp("/tmp/opencode/homescreen-process-");
  try {
    const result = await runIsolated({
      command: ["sh", "-c", "sleep 60 & printf '%s\\n' \"$!\"; printf early >&2; exit 23"],
      deadline: 1000,
      startup: { deadline: 250, readyFile: `${directory}/ready` },
    });

    expect(result).toMatchObject({ exit: 23, timedOut: false, timeoutPhase: null });
    expect(result.output).toMatch(/^\d+\nearly$/);
    await expectStopped(result.pid);
    await expectStopped(Number(result.output.split("\n")[0]));
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

test("keeps the missing-readiness error for a zero exit", async () => {
  const directory = await mkdtemp("/tmp/opencode/homescreen-process-");
  try {
    await expect(
      runIsolated({
        command: ["sh", "-c", "exit 0"],
        deadline: 1000,
        startup: { deadline: 30000, readyFile: `${directory}/ready` },
      }),
    ).rejects.toThrow("Child exited before startup readiness");
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

test("startup timeout captures output and removes the group before returning", async () => {
  const directory = await mkdtemp("/tmp/opencode/homescreen-process-");
  try {
    const result = await runIsolated({
      command: ["sh", "-c", "sleep 60 & printf '%s\\n' \"$!\"; printf starting >&2; wait"],
      deadline: 30000,
      startup: { deadline: 500, readyFile: `${directory}/ready` },
    });

    expect(result).toMatchObject({ exit: 137, timedOut: true, timeoutPhase: "startup" });
    expect(result.output).toMatch(/^\d+\nstarting$/);
    await expectStopped(result.pid);
    await expectStopped(Number(result.output.split("\n")[0]));
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

test("execution timeout starts at readiness and kills a descendant holding a pipe", async () => {
  const directory = await mkdtemp("/tmp/opencode/homescreen-process-");
  try {
    const readyFile = `${directory}/ready`;
    const result = await runIsolated({
      command: [
        "sh",
        "-c",
        'sleep 0.25; sleep 60 & printf \'%s\\n\' "$!"; printf ready >&2; touch "$1"; exit 0',
        "child",
        readyFile,
      ],
      deadline: 150,
      startup: { deadline: 30000, readyFile },
    });

    expect(result).toMatchObject({ exit: 0, timedOut: true, timeoutPhase: "running" });
    expect(result.output).toMatch(/^\d+\nready$/);
    await expectStopped(result.pid);
    await expectStopped(Number(result.output.split("\n")[0]));
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

test("interruption records output and removes the group before rejecting", async () => {
  const directory = await mkdtemp("/tmp/opencode/homescreen-process-");
  const controller = new AbortController();
  const resultFile = Bun.file(`${directory}/result`);
  const startedFile = `${directory}/started`;
  const run = runIsolated({
    command: [
      "sh",
      "-c",
      'sleep 60 & printf \'%s %s\\n\' "$$" "$!"; printf waiting >&2; touch "$1"; wait',
      "child",
      startedFile,
    ],
    deadline: 30000,
    startup: { deadline: 30000, readyFile: `${directory}/unreached` },
    signal: controller.signal,
    recordResult: async ({ output }) => {
      await Bun.write(resultFile, output);
    },
  }).then(
    () => null,
    (error: unknown) => error,
  );
  try {
    const deadline = performance.now() + 2000;
    while (!(await Bun.file(startedFile).exists()) && performance.now() < deadline)
      await Bun.sleep(10);
    const started = await Bun.file(startedFile).exists();
    const cancellation = new Error("Browser run canceled");
    controller.abort(cancellation);
    expect(await run).toBe(cancellation);

    expect(started).toBe(true);
    const output = await resultFile.text();
    expect(output).toMatch(/^\d+ \d+\nwaiting$/);
    const [pid, descendant] = output.split(/\s+/).map(Number);
    await expectStopped(Number(pid));
    await expectStopped(Number(descendant));
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

test("an already interrupted caller never spawns the command", async () => {
  const cancellation = new Error("Already canceled");
  await expect(
    runIsolated({
      command: ["/nonexistent-browser-command"],
      deadline: 1000,
      signal: AbortSignal.abort(cancellation),
    }),
  ).rejects.toThrow(cancellation);
});

test("a completed run leaves no startup observer or deadline timer keeping Bun alive", async () => {
  const directory = await mkdtemp("/tmp/opencode/homescreen-process-");
  try {
    const readyFile = `${directory}/ready`;
    const module = new URL("./process.ts", import.meta.url).pathname;
    const child = Bun.spawn(
      [
        process.execPath,
        "--eval",
        `
          import { runIsolated } from ${JSON.stringify(module)};
          const readyFile = ${JSON.stringify(readyFile)};
          const result = await runIsolated({
            command: ["touch", readyFile],
            deadline: 30000,
            startup: { deadline: 30000, readyFile },
          });
          console.log(result.exit, result.timedOut, result.timeoutPhase);
        `,
      ],
      { timeout: 3000, killSignal: "SIGKILL", stdout: "pipe", stderr: "inherit" },
    );
    const [exit, output] = await Promise.all([child.exited, new Response(child.stdout).text()]);
    expect(exit).toBe(0);
    expect(output).toBe("0 false null\n");
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

async function expectStopped(pid: number) {
  expect(pid).toBeGreaterThan(0);
  const stat = Bun.file(`/proc/${pid}/stat`);
  const status = await stat.text().catch((error: unknown) => {
    if (error instanceof Error && "code" in error && error.code === "ENOENT") return "";
    throw error;
  });
  if (status) expect(status).toMatch(/\) Z /);
}

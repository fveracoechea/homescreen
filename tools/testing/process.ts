function validateStartup(startup: { deadline: number; readyFile: string } | undefined) {
  if (
    startup &&
    (!Number.isSafeInteger(startup.deadline) || startup.deadline <= 0 || startup.deadline > 30000)
  )
    throw new Error("Invalid startup deadline");
}

export async function runIsolated(
  command: string[],
  deadline: number,
  env = process.env,
  startup?: { deadline: number; readyFile: string },
) {
  if (process.platform !== "linux")
    throw new Error("Browser process cleanup currently requires Linux process groups");
  validateStartup(startup);
  const child = Bun.spawn(command, { env, detached: true, stdout: "pipe", stderr: "pipe" });
  let timedOut = false;
  let done = false;
  let phase = startup ? "startup" : "running";
  let readinessError: unknown;
  function terminateGroup() {
    try {
      process.kill(-child.pid, "SIGKILL");
    } catch (error) {
      if (!(error instanceof Error && "code" in error && error.code === "ESRCH")) throw error;
    }
  }
  function expire() {
    timedOut = true;
    terminateGroup();
  }
  let timer = setTimeout(expire, startup?.deadline ?? deadline);
  async function observeStartup() {
    if (!startup) return;
    for (let wait = 0; wait <= startup.deadline && !done && !timedOut; wait += 10) {
      const ready = await Bun.file(startup.readyFile).exists();
      if (done || timedOut) return;
      if (ready) {
        clearTimeout(timer);
        phase = "running";
        timer = setTimeout(expire, deadline);
        return;
      }
      await Bun.sleep(10);
    }
  }
  const observer = observeStartup().catch((error: unknown) => {
    readinessError = error;
    terminateGroup();
  });
  try {
    const [exit, stdout, stderr] = await Promise.all([
      child.exited,
      new Response(child.stdout).text(),
      new Response(child.stderr).text(),
    ]);
    if (readinessError) throw readinessError;
    if (
      startup &&
      phase === "startup" &&
      exit === 0 &&
      !(await Bun.file(startup.readyFile).exists())
    )
      throw new Error("Child exited before startup readiness");
    return {
      exit,
      output: stdout + stderr,
      timedOut,
      pid: child.pid,
      timeoutPhase: timedOut ? phase : null,
    };
  } finally {
    done = true;
    clearTimeout(timer);
    terminateGroup();
    await observer;
    await verifyProcessGroup(child.pid);
  }
}

async function verifyProcessGroup(pid: number) {
  const deadline = performance.now() + 1000;
  for (const attempt of Array.from({ length: 10 }, (_, index) => index)) {
    const scan = Bun.spawn(["ps", "-eo", "pgid=,stat="], {
      stdout: "pipe",
      stderr: "pipe",
      timeout: 1000,
      killSignal: "SIGKILL",
    });
    const groups = await new Response(scan.stdout).text();
    if ((await scan.exited) !== 0) throw new Error("Could not verify browser process cleanup");
    const live = groups
      .trim()
      .split("\n")
      .some((line) => {
        const [group, state] = line.trim().split(/\s+/);
        return group === String(pid) && !state?.startsWith("Z");
      });
    if (!live) break;
    if (performance.now() >= deadline || attempt === 9)
      throw new Error("Browser process group survived cleanup");
    await Bun.sleep(100);
  }
}

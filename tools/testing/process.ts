export async function runIsolated(command: string[], deadline: number, env = process.env) {
  if (process.platform !== "linux")
    throw new Error("Browser process cleanup currently requires Linux process groups");
  const child = Bun.spawn(command, { env, detached: true, stdout: "pipe", stderr: "pipe" });
  let timedOut = false;
  function terminateGroup() {
    try {
      process.kill(-child.pid, "SIGKILL");
    } catch (error) {
      if (!(error instanceof Error && "code" in error && error.code === "ESRCH")) throw error;
    }
  }
  const timer = setTimeout(() => {
    timedOut = true;
    terminateGroup();
  }, deadline);
  try {
    const [exit, stdout, stderr] = await Promise.all([
      child.exited,
      new Response(child.stdout).text(),
      new Response(child.stderr).text(),
    ]);
    return { exit, output: stdout + stderr, timedOut, pid: child.pid };
  } finally {
    clearTimeout(timer);
    terminateGroup();
    await verifyProcessGroup(child.pid);
  }
}

async function verifyProcessGroup(pid: number) {
  for (let attempt = 0; ; attempt += 1) {
    const scan = Bun.spawn(["ps", "-eo", "pgid=,stat="], { stdout: "pipe", stderr: "pipe" });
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
    if (attempt >= 100) throw new Error("Browser process group survived cleanup");
    await Bun.sleep(10);
  }
}

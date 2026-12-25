import { Cause, Effect, Exit, Fiber, Option, Schedule, Stream } from "effect";

interface Startup {
  deadline: number;
  readyFile: string;
}

interface ProcessResult {
  exit: number;
  output: string;
  timedOut: boolean;
  pid: number;
  timeoutPhase: "startup" | "running" | null;
}

interface RunOptions {
  signal?: AbortSignal | undefined;
  recordResult?: (result: ProcessResult) => Promise<void>;
}

const waitForOutcome = Effect.fn("waitForBrowserProcessOutcome")(function* (
  deadline: number,
  startup: Startup | undefined,
  exit: Effect.Effect<number>,
  completion: Effect.Effect<unknown, Error>,
) {
  if (startup) {
    const readiness = yield* waitForReadiness(startup, exit);
    if (Option.isNone(readiness)) return "startup";
    if (!readiness.value) return "early-exit";
  }
  const result = yield* completion.pipe(Effect.timeoutOption(deadline));
  return Option.isNone(result) ? "running" : null;
});

function waitForReadiness(startup: Startup, exit: Effect.Effect<number>) {
  const ready = Effect.promise(() => Bun.file(startup.readyFile).exists());
  const poll = ready.pipe(
    Effect.repeat({ schedule: Schedule.spaced(10), until: (exists) => exists }),
  );
  return poll.pipe(
    Effect.raceFirst(exit.pipe(Effect.andThen(ready))),
    Effect.timeoutOption(startup.deadline),
  );
}

function readOutput(stream: ReadableStream<Uint8Array>) {
  return Stream.fromReadableStream({
    evaluate: () => stream,
    onError: (cause) => new Error("Could not read browser process output", { cause }),
  }).pipe(Stream.decodeText(), Stream.mkString);
}

export async function runIsolated(
  command: string[],
  deadline: number,
  env = process.env,
  startup?: Startup,
  options: RunOptions = {},
) {
  if (process.platform !== "linux")
    throw new Error("Browser process cleanup currently requires Linux process groups");
  if (
    startup &&
    (!Number.isSafeInteger(startup.deadline) || startup.deadline <= 0 || startup.deadline > 30000)
  )
    throw new Error("Invalid startup deadline");

  const outcome = await Effect.runPromiseExit(
    Effect.scoped(
      Effect.uninterruptibleMask((restore) =>
        Effect.gen(function* () {
          const outputScope = yield* Effect.scope;
          const { pid, completion, outcome } = yield* Effect.scoped(
            Effect.gen(function* () {
              const child = yield* Effect.acquireRelease(
                Effect.sync(() =>
                  Bun.spawn(command, { env, detached: true, stdout: "pipe", stderr: "pipe" }),
                ),
                ({ pid }) => terminateAndVerifyGroup(pid),
              );
              const exit = Effect.promise(() => child.exited);
              const completion = yield* Effect.all(
                [exit, readOutput(child.stdout), readOutput(child.stderr)],
                { concurrency: "unbounded" },
              ).pipe(Effect.forkIn(outputScope, { startImmediately: true }));
              const outcome = yield* Effect.exit(
                restore(waitForOutcome(deadline, startup, exit, Fiber.join(completion))),
              );
              return { pid: child.pid, completion, outcome };
            }),
          );
          const [exit, stdout, stderr] = yield* Fiber.join(completion).pipe(
            Effect.timeoutOrElse({
              duration: 1000,
              orElse: () =>
                Effect.fail(
                  new Error(`Could not drain browser process group ${pid} after cleanup`),
                ),
            }),
          );
          const phase = Exit.isSuccess(outcome) ? outcome.value : null;
          const timeoutPhase = phase === "startup" || phase === "running" ? phase : null;
          const result: ProcessResult = {
            exit,
            output: stdout + stderr,
            timedOut: timeoutPhase !== null,
            pid,
            timeoutPhase,
          };
          if (options.recordResult) {
            const recordResult = options.recordResult;
            yield* Effect.promise(() => recordResult(result));
          }
          if (Exit.isFailure(outcome)) return yield* Effect.failCause(outcome.cause);
          if (phase === "early-exit" && exit === 0)
            return yield* Effect.fail(new Error("Child exited before startup readiness"));
          return result;
        }),
      ),
    ),
    options.signal ? { signal: options.signal } : undefined,
  );
  if (Exit.isSuccess(outcome)) return outcome.value;
  if (options.signal?.aborted && Cause.hasInterruptsOnly(outcome.cause)) {
    options.signal.throwIfAborted();
  }
  throw Cause.squash(outcome.cause);
}

const terminateAndVerifyGroup = Effect.fn("terminateAndVerifyGroup")(function* (pid: number) {
  try {
    process.kill(-pid, "SIGKILL");
  } catch (cause) {
    if (!(cause instanceof Error && "code" in cause && cause.code === "ESRCH"))
      return yield* Effect.die(
        new Error(`Could not terminate browser process group ${pid}`, { cause }),
      );
  }

  const deadline = performance.now() + 1000;
  for (let attempt = 0; attempt < 10; attempt++) {
    const groups = yield* Effect.tryPromise({
      try: readProcessGroups,
      catch: (cause) =>
        new Error(`Could not verify browser process group ${pid} cleanup`, { cause }),
    }).pipe(Effect.orDie);
    const live = groups.split("\n").some((line) => {
      const [group, state] = line.trim().split(/\s+/);
      return group === String(pid) && !state?.startsWith("Z");
    });
    if (!live) return;
    if (performance.now() >= deadline || attempt === 9) break;
    yield* Effect.sleep(100);
  }
  return yield* Effect.die(new Error(`Browser process group ${pid} survived cleanup`));
});

async function readProcessGroups() {
  const scan = Bun.spawn(["ps", "-eo", "pgid=,stat="], {
    stdout: "pipe",
    stderr: "ignore",
    timeout: 1000,
    killSignal: "SIGKILL",
  });
  const [exit, output] = await Promise.all([scan.exited, new Response(scan.stdout).text()]);
  if (exit !== 0) throw new Error(`ps exited with status ${exit}`);
  return output;
}

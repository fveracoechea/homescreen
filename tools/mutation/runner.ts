const testDeadline = Number(process.env.MUTATION_TEST_DEADLINE ?? "2000");
if (![2000, 10000].includes(testDeadline)) throw new Error("Invalid mutation test deadline");

function stopGroup(pid: number): void {
  try {
    process.kill(-pid, "SIGKILL");
  } catch {
    /* The process group already exited. */
  }
}

async function runTests(tests: string[], groupFile: string) {
  const child = Bun.spawn(
    [
      process.execPath,
      "--no-install",
      "test",
      "--isolate",
      "--bail",
      ...tests.map((file) => `./${file}`),
    ],
    {
      cwd: process.cwd(),
      env: process.env,
      detached: true,
      stdin: "ignore",
      stdout: "pipe",
      stderr: "pipe",
    },
  );
  let timeout = false;
  let overflow = false;
  let bytes = 0;
  const timer = setTimeout(() => {
    timeout = true;
    stopGroup(child.pid);
  }, testDeadline);
  async function capture(stream: ReadableStream<Uint8Array>): Promise<string> {
    let output = "";
    const decoder = new TextDecoder();
    for await (const chunk of stream) {
      output += decoder.decode(chunk.subarray(0, Math.max(0, 512 * 1024 - bytes)), {
        stream: true,
      });
      bytes += chunk.byteLength;
      if (bytes > 512 * 1024) {
        overflow = true;
        stopGroup(child.pid);
        break;
      }
    }
    return output + decoder.decode();
  }
  const output = Promise.all([capture(child.stdout), capture(child.stderr)]);
  try {
    await Bun.write(groupFile, String(child.pid));
    const code = await child.exited;
    stopGroup(child.pid);
    const [stdout, stderr] = await output;
    return {
      code,
      complete: !timeout && !overflow && !child.signalCode,
      output: stdout + stderr,
      detail: timeout ? "timeout" : overflow ? "output-overflow" : String(child.signalCode ?? code),
    };
  } finally {
    clearTimeout(timer);
    stopGroup(child.pid);
    await Bun.write(groupFile, "");
  }
}

function classify(result: Awaited<ReturnType<typeof runTests>>): string {
  const { output } = result;
  if (!result.complete || !/Ran \d+ tests? across \d+ files?/.test(output)) return "incomplete";
  if (
    result.code === 0 &&
    /\b[1-9]\d* pass\b/.test(output) &&
    /\b0 fail\b/.test(output) &&
    !/\b[1-9]\d* (?:skip|todo)\b/.test(output)
  )
    return "passed";
  if (
    result.code === 1 &&
    /error: expect\(/.test(output) &&
    /\(fail\)/.test(output) &&
    !/\b[1-9]\d* errors?\b|Test timed out|^error: (?!expect\()|^(?:TypeError|ReferenceError|SyntaxError|RangeError|AggregateError|EvalError|URIError):/im.test(
      output,
    )
  )
    return "killed";
  return "incomplete";
}

const tests = (process.env.MUTATION_TESTS ?? "").split(",").filter(Boolean);
const journal = process.env.MUTATION_JOURNAL;
const groupFile = process.env.MUTATION_GROUP;
if (!journal || !groupFile || !tests.length)
  throw new Error("Missing mutation runner configuration");
const result = await runTests(tests, groupFile);
const status = classify(result);
const id = process.env.__STRYKER_ACTIVE_MUTANT__ ?? "dry";
const previous = await Bun.file(journal)
  .text()
  .catch(() => "");
await Bun.write(
  journal,
  `${previous}${id}:${status}:${result.detail}${status === "incomplete" ? `:${JSON.stringify(result.output.slice(-4000))}` : ""}\n`,
);
if (status !== "passed") console.error(result.output.slice(-12000));
process.exitCode = status === "killed" || (id === "dry" && status !== "passed") ? 1 : 0;

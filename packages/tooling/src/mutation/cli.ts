// Bun has no temporary-directory, symlink, stat or recursive-removal API.
import { mkdir, mkdtemp, rm, lstat, realpath } from "node:fs/promises";
// Bun has no path manipulation API.
import { join } from "node:path";
import { selection } from "./selection";
import type { Selection } from "./selection";
import { mutationBudget } from "./budget";
import { WorkspaceFixture } from "../testing/workspace";

let interrupted = false;

async function snapshot(root: string, destination: string): Promise<void> {
  const listed = Bun.spawnSync(
    ["git", "ls-files", "--cached", "--others", "--exclude-standard", "-z"],
    { cwd: root, timeout: 10000, maxBuffer: 8 * 1024 * 1024 },
  );
  if (listed.exitCode !== 0 || listed.signalCode) throw new Error("Cannot list checkout files");
  const files = new Set(listed.stdout.toString().split("\0").filter(Boolean));
  if (files.size > 5000) throw new Error("Snapshot exceeds 5000 files");
  let total = 0;
  for (const file of files) {
    if (/(^|\/)(?:\.env[^/]*|\.git|node_modules|coverage|dist|\.stryker-tmp)(\/|$)/.test(file))
      continue;
    if (file.split("/").some((part) => part === ".." || part === ""))
      throw new Error(`Unsafe snapshot path: ${file}`);
    let current = root;
    let missing = false;
    for (const part of file.split("/")) {
      current += `/${part}`;
      const stat = await lstat(current).catch(() => undefined);
      if (!stat) {
        missing = true;
        break;
      }
      if (stat.isSymbolicLink()) throw new Error(`Snapshot refuses symlinks: ${file}`);
    }
    if (missing) continue;
    const input = Bun.file(`${root}/${file}`);
    total += input.size;
    if (input.size > 20 * 1024 * 1024 || total > 100 * 1024 * 1024)
      throw new Error("Snapshot exceeds size bounds");
    await Bun.write(`${destination}/${file}`, input);
  }
  await WorkspaceFixture.link({ root, destination });
  await Bun.write(`${destination}/.mutation-config.json`, "{}");
}

async function execute(
  root: string,
  selected: Selection,
  budget: ReturnType<typeof mutationBudget>,
): Promise<number> {
  const base = process.env.TMPDIR ?? "/tmp/opencode";
  await mkdir(base, { recursive: true });
  const directory = await mkdtemp(join(base, "homescreen-mutation-"));
  try {
    await snapshot(root, directory);
    const child = Bun.spawn([process.execPath, "--no-install", `${import.meta.dir}/executor.ts`], {
      cwd: directory,
      detached: true,
      stdin: "ignore",
      stdout: "inherit",
      stderr: "inherit",
      env: {
        PATH: process.env.PATH,
        HOME: directory,
        TMPDIR: directory,
        CI: "true",
        NO_COLOR: "1",
        MUTATION_TESTS: selected.tests.join(","),
        MUTATION_PATTERNS: selected.mutate.join(","),
        MUTATION_JOURNAL: `${directory}/journal.txt`,
        MUTATION_GROUP: `${directory}/active-group.txt`,
        MUTATION_RUNNER: `${import.meta.dir}/runner.ts`,
        MUTATION_TEST_DEADLINE: String(budget.testDeadline),
      },
    });
    const stop = () => {
      try {
        process.kill(-child.pid, "SIGKILL");
      } catch {
        /* The process group already exited. */
      }
    };
    const timer = setTimeout(stop, budget.runDeadline);
    const cancel = () => {
      interrupted = true;
      stop();
    };
    process.once("SIGTERM", cancel);
    process.once("SIGINT", cancel);
    try {
      const code = await child.exited;
      return !interrupted && !child.signalCode && [0, 4, 5, 6].includes(code) ? code : 5;
    } finally {
      clearTimeout(timer);
      stop();
      process.removeListener("SIGTERM", cancel);
      process.removeListener("SIGINT", cancel);
    }
  } finally {
    const active = Number(
      await Bun.file(`${directory}/active-group.txt`)
        .text()
        .catch(() => ""),
    );
    if (Number.isSafeInteger(active) && active > 0) {
      try {
        process.kill(-active, "SIGKILL");
      } catch {
        /* The test process group already exited. */
      }
    }
    await rm(directory, { recursive: true, force: true });
  }
}

async function main(): Promise<number> {
  if (process.platform !== "linux")
    throw new Error("Mutation process-group cleanup currently requires Linux");
  const budget = mutationBudget(process.argv.slice(2));
  const args = budget.args;
  let since: string | undefined;
  if (args[0] === "--since") {
    args.shift();
    since = args.shift();
    if (!since) throw new Error("--since requires an explicit ref");
  }
  const root = await realpath(process.cwd());
  const checkout = Bun.spawnSync(["git", "rev-parse", "--show-toplevel"], {
    cwd: root,
    timeout: 10000,
    maxBuffer: 8 * 1024 * 1024,
  });
  if (checkout.exitCode !== 0 || checkout.stdout.toString().trim() !== root)
    throw new Error("Run mutate at the checkout root");
  const selected = await selection.select(root, args, since);
  const missing = selected.filter((entry) => !entry.tests.length);
  if (missing.length) {
    console.error(`Missing beside-tests: ${missing.map((entry) => entry.unit).join(", ")}`);
    return 3;
  }
  let outcome = 0;
  for (const entry of selected) {
    console.log(`Mutating ${entry.mutate.join(", ")} with ${entry.tests.join(", ")}`);
    const code = await execute(root, entry, budget);
    if (code > outcome) outcome = code;
    if (interrupted) break;
  }
  return outcome;
}

try {
  process.exitCode = await main();
} catch (error) {
  console.error(String(error));
  process.exitCode = 2;
}

// Bun has no directory listing or canonical-path API.
import { readdir, lstat } from "node:fs/promises";
// Bun has no path manipulation API.
import { dirname, basename } from "node:path";
import ts from "typescript";

export interface Selection {
  unit: string;
  tests: string[];
  mutate: string[];
}

function testStem(file: string): string | undefined {
  return /^(.*)(?:\.(?:test|spec|scenarios?)|_(?:test|spec))\.tsx?$/.exec(file)?.[1];
}

async function owner(root: string, file: string): Promise<string> {
  const stem = testStem(file);
  if (!stem) return file;
  let candidate = stem;
  while (candidate) {
    const units: string[] = [];
    for (const extension of ["ts", "tsx"]) {
      const unit = `${candidate}.${extension}`;
      if (!testStem(unit) && eligible(unit) && (await Bun.file(`${root}/${unit}`).exists()))
        units.push(unit);
    }
    if (units.length > 1) throw new Error(`Ambiguous owner for ${file}`);
    if (units[0]) return units[0];
    const dot = basename(candidate).lastIndexOf(".");
    if (dot < 0) break;
    candidate = `${dirname(candidate)}/${basename(candidate).slice(0, dot)}`;
  }
  throw new Error(`No owning unit for ${file}`);
}

function eligible(file: string): boolean {
  const runtimeFixture =
    /^packages\/tooling\/src\/testing\/fixtures\/[a-z]+(?:-[a-z]+)*(?:\.(?:helper|test|spec|scenarios?))?\.tsx?$/.test(
      file,
    );
  return (
    /^(apps\/(?:tv|server)\/src|packages\/(?:contracts|tooling)\/src|native)\/[A-Za-z0-9_./-]+\.tsx?$/.test(
      file,
    ) &&
    !(file.startsWith("apps/server/") && /\.browser\.tsx?$/.test(file)) &&
    (runtimeFixture ||
      !/(^|\/)(?:\.{1,2}|fixtures|__fixtures__|__tests__|generated|vendor|node_modules|dist|coverage)(\/|$)/.test(
        file,
      )) &&
    !/(?:\.d|\.generated)\.tsx?$/.test(file) &&
    (!/[._](?:test|spec)\./.test(file) || /[._](?:test|spec)\.tsx?$/.test(file)) &&
    !file.includes("//")
  );
}

async function safeFile(root: string, file: string): Promise<void> {
  if (!eligible(file)) throw new Error(`Unsupported or unsafe target: ${file}`);
  let current = root;
  for (const part of file.split("/")) {
    current += `/${part}`;
    if ((await lstat(current)).isSymbolicLink()) throw new Error(`Symlink target: ${file}`);
  }
  if (!(await lstat(current)).isFile()) throw new Error(`Not a file: ${file}`);
}

function git(root: string, ...args: string[]): string {
  const result = Bun.spawnSync(["git", ...args], {
    cwd: root,
    stdout: "pipe",
    stderr: "pipe",
    timeout: 10000,
    maxBuffer: 8 * 1024 * 1024,
  });
  if (result.exitCode !== 0 || result.signalCode)
    throw new Error(`Git/ref failure: ${result.stderr.toString()}`);
  return result.stdout.toString();
}

function resolveRef(root: string, ref: string): string {
  if (!ref || ref.startsWith("-")) throw new Error("Invalid explicit ref");
  return git(root, "rev-parse", "--verify", "--end-of-options", `${ref}^{commit}`).trim();
}

function changedFiles(root: string, ref: string): string[] {
  return [
    ...new Set(
      (
        git(
          root,
          "diff",
          "--no-ext-diff",
          "--no-textconv",
          "--no-renames",
          "--name-only",
          "-z",
          ref,
          "--",
        ) + git(root, "ls-files", "--others", "--exclude-standard", "-z")
      )
        .split("\0")
        .filter(eligible),
    ),
  ].sort();
}

function changedRanges(root: string, ref: string, unit: string): string[] {
  const tracked = git(root, "ls-files", "--", unit).trim();
  if (!tracked) return [unit];
  const diff = git(
    root,
    "diff",
    "--no-ext-diff",
    "--no-textconv",
    "--no-renames",
    "--unified=0",
    ref,
    "--",
    unit,
  );
  const ranges: string[] = [];
  for (const match of diff.matchAll(/^@@ -\d+(?:,\d+)? \+(\d+)(?:,(\d+))? @@/gm)) {
    const start = Number(match[1]);
    const count = Number(match[2] ?? 1);
    if (count > 0) ranges.push(`${unit}:${start}-${start + count - 1}`);
  }
  return ranges;
}

async function directTests(root: string, unit: string): Promise<string[]> {
  const tests: string[] = [];
  for (const entry of await readdir(`${root}/${dirname(unit)}`)) {
    const file = `${dirname(unit)}/${entry}`;
    if (testStem(file) && (await owner(root, file).catch(() => "")) === unit) {
      await safeFile(root, file);
      tests.push(file);
    }
  }
  return tests.sort();
}

async function checkSuppressions(root: string, unit: string): Promise<void> {
  const text = await Bun.file(`${root}/${unit}`).text();
  const scanner = ts.createScanner(ts.ScriptTarget.Latest, false, ts.LanguageVariant.JSX, text);
  for (let token = scanner.scan(); token !== ts.SyntaxKind.EndOfFileToken; token = scanner.scan()) {
    if (
      token !== ts.SyntaxKind.SingleLineCommentTrivia &&
      token !== ts.SyntaxKind.MultiLineCommentTrivia
    )
      continue;
    const comment = scanner.getTokenText();
    if (!/Stryker\s+(?:disable|restore)/i.test(comment)) continue;
    if (!/^\/\/ Stryker disable next-line [A-Z][A-Za-z]+: .{10,}$/.test(comment))
      throw new Error(
        `Invalid mutation suppression in ${unit}; name one next-line mutator and explain the reason`,
      );
  }
}

async function changedUnits(root: string, ref: string): Promise<string[]> {
  const units: string[] = [];
  for (const file of changedFiles(root, ref)) {
    if (!(await lstat(`${root}/${file}`).catch(() => undefined))) continue;
    await safeFile(root, file);
    if (!testStem(file)) {
      units.push(file);
      continue;
    }
    const unit = await owner(root, file);
    if (!changedRanges(root, ref, unit).length)
      throw new Error(
        `Changed tests require explicit owning-unit selection without --since: ${unit}`,
      );
  }
  return units;
}

async function select(root: string, targets: string[], since?: string): Promise<Selection[]> {
  if (!targets.length && since === undefined)
    throw new Error("Select explicit units or use --since <explicit-ref>");
  const ref = since === undefined ? undefined : resolveRef(root, since);
  const candidates = ref && !targets.length ? await changedUnits(root, ref) : targets;
  const result: Selection[] = [];
  for (const target of candidates) {
    await safeFile(root, target);
    const unit = await owner(root, target);
    await safeFile(root, unit);
    await checkSuppressions(root, unit);
    if (result.some((entry) => entry.unit === unit)) continue;
    const tests = await directTests(root, unit);
    const mutate = ref === undefined ? [unit] : changedRanges(root, ref, unit);
    if (!mutate.length && targets.length)
      throw new Error(
        `No changed production lines for ${unit}; select it explicitly without --since`,
      );
    if (mutate.length) result.push({ unit, tests, mutate });
  }
  if (!result.length)
    throw new Error("No changed production lines; select owning units explicitly without --since");
  return result;
}

export const selection = { select };

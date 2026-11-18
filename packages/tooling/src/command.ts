const formatter = Bun.fileURLToPath(
  new URL("./bin/oxfmt", import.meta.resolve("oxfmt/package.json")),
);
const linter = Bun.fileURLToPath(
  new URL("./bin/oxlint", import.meta.resolve("oxlint/package.json")),
);
const commands = new Map<string, readonly string[]>(
  Object.entries({
    format: [
      formatter,
      "--ignore-path",
      ".gitignore",
      "--ignore-path",
      ".oxfmtignore",
      "--write",
      ".",
    ],
    "format:check": [
      formatter,
      "--ignore-path",
      ".gitignore",
      "--ignore-path",
      ".oxfmtignore",
      "--check",
      ".",
    ],
    lint: [
      linter,
      "--config",
      ".oxlintrc.json",
      "--type-aware",
      "--deny-warnings",
      "--report-unused-disable-directives",
    ],
    intent: [Bun.fileURLToPath(new URL("./cli.mjs", import.meta.resolve("@tanstack/intent")))],
  }),
);
const name = process.argv[2];
const command = name ? commands.get(name) : undefined;
if (!command) throw new Error("Unknown tooling command");
const [entry, ...args] = command;
if (!entry) throw new Error("Missing tooling executable");
const child = Bun.spawn([process.execPath, entry, ...args, ...process.argv.slice(3)], {
  stdout: "inherit",
  stderr: "inherit",
  env:
    name === "lint"
      ? {
          ...process.env,
          OXLINT_TSGOLINT_PATH: Bun.resolveSync(
            `@oxlint-tsgolint/${process.platform}-${process.arch}/tsgolint${process.platform === "win32" ? ".exe" : ""}`,
            Bun.fileURLToPath(new URL("./", import.meta.resolve("oxlint-tsgolint/package.json"))),
          ),
        }
      : process.env,
});
process.exitCode = await child.exited;

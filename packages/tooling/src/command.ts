const commands = new Map<string, readonly string[]>(
  Object.entries({
    format: [
      "oxfmt:bin/oxfmt",
      "--ignore-path",
      ".gitignore",
      "--ignore-path",
      ".oxfmtignore",
      "--write",
      ".",
    ],
    "format:check": [
      "oxfmt:bin/oxfmt",
      "--ignore-path",
      ".gitignore",
      "--ignore-path",
      ".oxfmtignore",
      "--check",
      ".",
    ],
    lint: [
      "oxlint:bin/oxlint",
      "--config",
      ".oxlintrc.json",
      "--type-aware",
      "--deny-warnings",
      "--report-unused-disable-directives",
    ],
    intent: ["@tanstack/intent/dist/cli.mjs"],
  }),
);
const name = process.argv[2];
const command = name ? commands.get(name) : undefined;
if (!command) throw new Error("Unknown tooling command");
const [entry, ...args] = command;
if (!entry) throw new Error("Missing tooling executable");
const child = Bun.spawn([process.execPath, executable(entry), ...args, ...process.argv.slice(3)], {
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

function executable(entry: string) {
  const [name, file] = entry.split(":");
  return Bun.fileURLToPath(
    file
      ? new URL(`./${file}`, import.meta.resolve(`${name}/package.json`))
      : import.meta.resolve(entry),
  );
}

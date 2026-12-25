export async function formatGeneratedSchema(path: string) {
  const formatter = Bun.fileURLToPath(
    new URL("./bin/oxfmt", import.meta.resolve("oxfmt/package.json")),
  );
  const formatted = Bun.spawn(
    [process.execPath, formatter, "--no-ignore=config", "--write", path],
    {
      stdout: "inherit",
      stderr: "inherit",
    },
  );
  if (await formatted.exited) throw new Error(`Schema formatting failed: ${path}`);
}

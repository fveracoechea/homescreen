export function zodSchemas(target: string, generateReusableSchemas = true) {
  return {
    client: "zod",
    mode: "single",
    target,
    fileExtension: ".ts",
    override: {
      header: false,
      zod: {
        version: 4,
        generateReusableSchemas,
        strict: { param: true, query: true, header: false, body: true, response: false },
        generate: { param: true, query: true, header: true, body: true, response: true },
      },
    },
  } as const;
}

export async function formatGeneratedSchemas(directory: string) {
  const formatter = Bun.fileURLToPath(
    new URL("./bin/oxfmt", import.meta.resolve("oxfmt/package.json")),
  );
  const formatted = Bun.spawn([process.execPath, formatter, "--write", directory], {
    stdout: "inherit",
    stderr: "inherit",
  });
  if (await formatted.exited) throw new Error(`Schema formatting failed: ${directory}`);
}

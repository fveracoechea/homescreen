export async function buildServerTypes() {
  const compiler = Bun.fileURLToPath(
    new URL("./bin/tsc", import.meta.resolve("typescript7/package.json")),
  );
  const child = Bun.spawn(
    [process.execPath, "--no-env-file", compiler, "-p", "apps/server/tsconfig.rpc.json"],
    {
      stdout: "inherit",
      stderr: "inherit",
      timeout: 15000,
      killSignal: "SIGKILL",
    },
  );
  if ((await child.exited) !== 0) throw new Error("Server RPC declaration build failed");
}

if (import.meta.main) await buildServerTypes();

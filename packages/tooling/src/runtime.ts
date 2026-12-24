if (Bun.version !== "1.5.0") {
  throw new Error(`Expected Bun 1.5.0, received ${Bun.version}`);
}
if (process.env.npm_execpath && !process.env.npm_execpath.includes("bun")) {
  throw new Error("Use Bun to install dependencies");
}
if (!(await Bun.file(new URL("../../../bun.lock", import.meta.url)).exists())) {
  throw new Error("The committed bun.lock is required for reproducible installation");
}

const compiler = Bun.fileURLToPath(
  new URL("./bin/tsc", import.meta.resolve("typescript7/package.json")),
);

for (const [pattern, config] of [
  ["tools/**/*.{ts,tsx}", "tsconfig.tools.json"],
  ["tools/testing/fixtures/*.{ts,tsx}", "tsconfig.browser-fixtures.json"],
  ["src/**/*.{ts,tsx}", "tsconfig.browser.json"],
  ["companion/**/*.ts", "tsconfig.companion.json"],
  ["app-server/**/*.ts", "tsconfig.app-server.json"],
  ["native/**/*.ts", "tsconfig.tv.json"],
  ["{src,companion,app-server,native}/**/*.test.{ts,tsx}", "tsconfig.tests.json"],
] as const) {
  const hasInputs = Array.from(new Bun.Glob(pattern).scanSync()).some(
    (file) =>
      (config === "tsconfig.browser-fixtures.json" && !/\.data\.tsx?$/.test(file)) ||
      config === "tsconfig.tools.json" ||
      config === "tsconfig.tests.json" ||
      (config !== "tsconfig.browser-fixtures.json" && !/\.test\.tsx?$/.test(file)),
  );
  if (!hasInputs) continue;
  const child = Bun.spawn([process.execPath, compiler, "-p", config], {
    stdout: "inherit",
    stderr: "inherit",
  });
  if ((await child.exited) !== 0) process.exit(1);
}

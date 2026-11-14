for (const [pattern, config] of [
  ["tools/**/*.{ts,tsx}", "tsconfig.tools.json"],
  ["src/**/*.{ts,tsx}", "tsconfig.browser.json"],
  ["companion/**/*.ts", "tsconfig.companion.json"],
  ["native/**/*.ts", "tsconfig.tv.json"],
  ["{src,companion,native}/**/*.test.{ts,tsx}", "tsconfig.tests.json"],
] as const) {
  const hasInputs = Array.from(new Bun.Glob(pattern).scanSync()).some(
    (file) =>
      config === "tsconfig.tools.json" ||
      config === "tsconfig.tests.json" ||
      !/\.test\.tsx?$/.test(file),
  );
  if (!hasInputs) continue;
  const child = Bun.spawn(["bun", "node_modules/typescript7/bin/tsc", "-p", config], {
    stdout: "inherit",
    stderr: "inherit",
  });
  if ((await child.exited) !== 0) process.exit(1);
}

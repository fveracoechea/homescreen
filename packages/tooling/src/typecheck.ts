import { buildServerTypes } from "./server-types";

if (await Bun.file("apps/server/src/rpc.ts").exists()) {
  await buildServerTypes();
}

const compiler = Bun.fileURLToPath(
  new URL("./dist/effect-tsgo.cjs", import.meta.resolve("@effect/tsgo/package.json")),
);

for (const [pattern, config] of [
  ["packages/tooling/src/**/*.{ts,tsx}", "packages/tooling/tsconfig.json"],
  [
    "packages/tooling/src/testing/fixtures/*.{ts,tsx}",
    "packages/tooling/tsconfig.browser-fixtures.json",
  ],
  ["packages/contracts/src/**/*.ts", "packages/contracts/tsconfig.json"],
  ["apps/tv/src/**/*.{ts,tsx}", "apps/tv/tsconfig.json"],
  ["apps/tv/src/**/*.test.{ts,tsx}", "apps/tv/tsconfig.tests.json"],
  ["apps/server/src/**/*.ts", "apps/server/tsconfig.json"],
  ["native/**/*.ts", "tsconfig.tv.json"],
] as const) {
  if (!Array.from(new Bun.Glob(pattern).scanSync()).some((file) => !/\.data\.tsx?$/.test(file)))
    continue;
  const child = Bun.spawn([process.execPath, compiler, "tsc@7.0.2", "-p", config], {
    stdout: "inherit",
    stderr: "inherit",
  });
  if ((await child.exited) !== 0) process.exit(1);
}

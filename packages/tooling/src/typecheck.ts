import { buildServerTypes } from "./server-types";
import { validateServerTypes } from "./server-types-consumer";

if (await Bun.file("apps/server/src/rpc.ts").exists()) {
  await buildServerTypes();
  await validateServerTypes();
}

const compiler = Bun.fileURLToPath(
  new URL("./bin/tsc", import.meta.resolve("typescript7/package.json")),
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
  const child = Bun.spawn([process.execPath, compiler, "-p", config], {
    stdout: "inherit",
    stderr: "inherit",
  });
  if ((await child.exited) !== 0) process.exit(1);
}

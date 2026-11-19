import { expect, test } from "bun:test";
// Bun has no temporary-directory, symlink or recursive-removal API.
import { mkdtemp, mkdir, symlink, rm } from "node:fs/promises";
import { buildServerTypes } from "./server-types";

test("the public RPC declaration preserves route inference in browser-only TypeScript 6 and 7 consumers", async () => {
  await buildServerTypes();
  const directory = await mkdtemp("/tmp/opencode/rpc-types-");
  try {
    await mkdir(`${directory}/node_modules/@homescreen`, { recursive: true });
    await symlink(
      `${process.cwd()}/apps/server`,
      `${directory}/node_modules/@homescreen/server`,
      "dir",
    );
    await symlink(
      `${process.cwd()}/apps/server/node_modules/hono`,
      `${directory}/node_modules/hono`,
      "dir",
    );
    await Bun.write(
      `${directory}/tsconfig.json`,
      JSON.stringify({
        compilerOptions: {
          target: "ES2022",
          module: "Preserve",
          moduleResolution: "Bundler",
          strict: true,
          noUncheckedIndexedAccess: true,
          exactOptionalPropertyTypes: true,
          noEmit: true,
          types: [],
          lib: ["ES2022", "DOM", "DOM.Iterable"],
          skipLibCheck: false,
        },
        files: ["consumer.ts"],
      }),
    );
    const source = `import { hc } from "hono/client";
import type { AppType } from "@homescreen/server/rpc";
const client = hc<AppType>("https://127.0.0.1:4443");
const response = await client.status.primary.$get({query:{}});
const data = await response.json();
if (data.availability === "available") { const state:string = data.state; }
const health = await (await client.health.$get({query:{}})).json();
const version:1 = health.version;
const action = await (await client.actions["synthetic-press"].$post({query:{}})).json();
const outcome:"accepted"|"unknown"|"not_submitted" = action.outcome;
// @ts-expect-error The browser project must not acquire Bun globals through RPC declarations.
Bun.env;
// @ts-expect-error The browser project must not acquire Node globals through RPC declarations.
process.env;
`;
    const rejected = [
      "client.status.other.$get({query:{}});",
      "client.status.primary.$post({query:{}});",
      'client.status.primary.$get({query:{entity:"forbidden"}});',
      'client.actions["synthetic-press"].$post({query:{},json:{entity:"forbidden"}});',
      "const invalid:string = health.version;",
      "data.secret;",
    ];
    for (const name of ["typescript", "typescript7"]) {
      const compiler = Bun.fileURLToPath(
        new URL("./bin/tsc", import.meta.resolve(`${name}/package.json`)),
      );
      await Bun.write(`${directory}/consumer.ts`, source);
      const valid = Bun.spawnSync(
        [process.execPath, "--no-env-file", compiler, "-p", directory, "--listFiles"],
        {
          stdout: "pipe",
          stderr: "pipe",
          timeout: 15000,
        },
      );
      const output = valid.stdout.toString() + valid.stderr.toString();
      expect(valid.exitCode, output).toBe(0);
      expect(output).not.toContain(`${process.cwd()}/apps/server/src/main.ts`);
      expect(output).not.toContain("@types/bun");
      await Bun.write(`${directory}/consumer.ts`, source + rejected.join("\n"));
      const invalid = Bun.spawnSync(
        [process.execPath, "--no-env-file", compiler, "-p", directory],
        {
          stdout: "pipe",
          stderr: "pipe",
          timeout: 15000,
        },
      );
      const errors = invalid.stdout.toString() + invalid.stderr.toString();
      expect(invalid.exitCode, errors).not.toBe(0);
      const first = source.split("\n").length;
      for (const index of rejected.keys())
        expect(errors).toContain(`consumer.ts(${first + index},`);
    }
    expect(() => import.meta.resolve("@homescreen/server/rpc")).toThrow();
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
}, 90000);

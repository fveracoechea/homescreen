// Bun has no temporary-directory, symlink or recursive-removal API.
import { mkdtemp, mkdir, symlink, rm } from "node:fs/promises";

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

function compile(name: string, directory: string, listFiles = false) {
  const compiler = Bun.fileURLToPath(
    new URL("./bin/tsc", import.meta.resolve(`${name}/package.json`)),
  );
  const result = Bun.spawnSync(
    [
      process.execPath,
      "--no-env-file",
      compiler,
      "-p",
      directory,
      ...(listFiles ? ["--listFiles"] : []),
    ],
    { stdout: "pipe", stderr: "pipe", timeout: 15000 },
  );
  return { exitCode: result.exitCode, output: result.stdout.toString() + result.stderr.toString() };
}

function requireConsumer(condition: boolean, name: string, output: string): void {
  if (!condition) throw new Error(`RPC browser consumer (${name}) failed:\n${output}`);
}

/** Validate already-emitted declarations without rebuilding or loading a server runtime. */
export async function validateServerTypes() {
  const root = process.cwd();
  const directory = await mkdtemp("/tmp/opencode/rpc-types-");
  try {
    await mkdir(`${directory}/node_modules/@homescreen`, { recursive: true });
    await symlink(`${root}/apps/server`, `${directory}/node_modules/@homescreen/server`, "dir");
    await symlink(`${root}/apps/server/node_modules/hono`, `${directory}/node_modules/hono`, "dir");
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
    for (const name of ["typescript", "typescript7"]) {
      await Bun.write(`${directory}/consumer.ts`, source);
      const valid = compile(name, directory, true);
      requireConsumer(valid.exitCode === 0, name, valid.output);
      requireConsumer(
        !valid.output.includes(`${root}/apps/server/src/main.ts`),
        name,
        valid.output,
      );
      requireConsumer(!valid.output.includes("@types/bun"), name, valid.output);
      await Bun.write(`${directory}/consumer.ts`, source + rejected.join("\n"));
      const invalid = compile(name, directory);
      requireConsumer(invalid.exitCode !== 0, name, invalid.output);
      const first = source.split("\n").length;
      for (const index of rejected.keys())
        requireConsumer(
          invalid.output.includes(`consumer.ts(${first + index},`),
          name,
          invalid.output,
        );
    }
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
}

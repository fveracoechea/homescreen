import { expect, test } from "bun:test";
import { mkdir, mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";

const repo = Bun.fileURLToPath(new URL("../../../../", import.meta.url));
const lint = Bun.fileURLToPath(new URL("./bin/oxlint", import.meta.resolve("oxlint/package.json")));

async function lintFixture(path: string, source: string) {
  const directory = await mkdtemp(join(tmpdir(), "homescreen-lint-"));
  try {
    const file = join(directory, path);
    await mkdir(dirname(file), { recursive: true });
    await Bun.write(file, source);
    const result = Bun.spawnSync(
      [process.execPath, lint, "-c", ".oxlintrc.json", "-A", "all", file],
      {
        cwd: repo,
        stdout: "pipe",
        stderr: "pipe",
      },
    );
    return { status: result.exitCode, output: result.stdout.toString() + result.stderr.toString() };
  } finally {
    await rm(directory, { recursive: true });
  }
}

test("TV UI cannot import Effect as a value, even under an alias", async () => {
  const result = await lintFixture(
    "apps/tv/src/components/card.tsx",
    `import { Effect as Fx } from "effect"; export const task = Fx.succeed(1);`,
  );
  expect(result.output).toContain("tv-effect(boundary)");
  expect(result.output).toContain("Import only Data, Equal, Match, Result, or Effect types");
  expect(result.status).toBe(1);
});

test.each([
  `import { Schema as S } from "effect"; export const Parse = S.URLFromString;`,
  `import { URLFromString as Parse } from "effect/Schema"; export { Parse };`,
  `export const valid = URL.canParse(input);`,
  `export const signal = AbortSignal["any"](signals);`,
])("TV code rejects Chromium 94 incompatibility: %s", async (source) => {
  const result = await lintFixture("apps/tv/src/modules/example/main.ts", source);
  expect(result.output).toContain("Use APIs available in Chromium 94.");
  expect(result.status).toBe(1);
});

test("TV reducers cannot call tagged enum $match", async () => {
  const result = await lintFixture(
    "apps/tv/src/modules/example/ui/panel.tsx",
    `export const next = Steps.$match(state, handlers);`,
  );
  expect(result.output).toContain("Use exhaustive Match instead of $match.");
  expect(result.status).toBe(1);
});

test("TV UI can import the pure Effect helpers and use type-only imports", async () => {
  const result = await lintFixture(
    "apps/tv/src/modules/example/ui/card.tsx",
    `
      import { Data, Equal, Match as Pattern, Result, type Layer } from "effect";
      import type { Effect } from "effect/Effect";
      import * as Results from "effect/Result";

      export const helpers = { Data, Equal, Pattern, Result, Results };

      export type Contract = Effect<Layer.Layer<never>>;
    `,
  );
  expect(result.output).not.toContain("tv-effect(boundary)");
  expect(result.status, result.output).toBe(0);
});

test.each([
  `import * as Fx from "effect"; export const helpers = Fx;`,
  `import "effect";`,
  `export { Effect as Fx } from "effect";`,
  `export * as Fx from "effect";`,
  `export const load = () => import("effect");`,
  `export const load = () => import(\`effect/Effect\`);`,
  `export const load = () => require("effect/Layer");`,
  `import Fx = require("effect"); export const helpers = Fx;`,
  `import * as Schema from "effect/Schema"; export { Schema };`,
  `import { BunRuntime } from "@effect/platform-bun"; export { BunRuntime };`,
])("TV UI rejects a non-allowlisted Effect value source: %s", async (source) => {
  const result = await lintFixture("apps/tv/src/modules/example/ui/card.tsx", source);
  expect(result.output).toContain("tv-effect(boundary)");
  expect(result.status).toBe(1);
});

test.each([
  `import type * as EffectTypes from "effect"; export type Value = EffectTypes.Effect.Effect<never>;`,
  `import type Fx = require("effect"); export type Value = Fx.Effect.Effect<never>;`,
  `import { type Effect } from "effect/Effect"; export type Value = Effect<never>;`,
  `export type { Effect } from "effect";`,
  `export { type Layer } from "effect";`,
  `export { type Effect } from "effect/Effect";`,
  `export type Value = import("effect/Effect").Effect<never>;`,
  `export { Data as Tags } from "effect";`,
  `export const load = () => import("effect/Match");`,
])("TV UI permits approved type and value sources: %s", async (source) => {
  const result = await lintFixture("apps/tv/src/modules/example/ui/card.tsx", source);
  expect(result.status, result.output).toBe(0);
});

test("a TV feature cannot construct another managed runtime using an aliased import", async () => {
  const result = await lintFixture(
    "apps/tv/src/modules/example/main.ts",
    `import { ManagedRuntime as Runtime } from "effect"; export const own = Runtime.make(layer);`,
  );
  expect(result.output).toContain(
    "Construct the TV managed runtime only in apps/tv/src/runtime.ts.",
  );
  expect(result.status).toBe(1);
});

test.each([
  `import * as Fx from "effect"; export const own = Fx.ManagedRuntime["make"](layer);`,
  `import { make as create } from "effect/ManagedRuntime"; export const own = create(layer);`,
  `import * as Runtime from "effect/ManagedRuntime"; const { make: create } = Runtime; export const own = create(layer);`,
  `export { make as create } from "effect/ManagedRuntime";`,
  `export const own = async () => (await import("effect/ManagedRuntime")).make(layer);`,
  `const { make: create } = require("effect/ManagedRuntime"); export const own = create(layer);`,
  `import { ManagedRuntime as Runtime } from "effect"; const alias = Runtime; export const own = alias.make(layer);`,
  `import * as Fx from "effect"; const { ManagedRuntime: Runtime } = Fx; export const own = Runtime.make(layer);`,
])(
  "TV code outside the runtime entry cannot get the managed runtime constructor: %s",
  async (source) => {
    const result = await lintFixture("apps/tv/src/modules/example/main.ts", source);
    expect(result.output).toContain(
      "Construct the TV managed runtime only in apps/tv/src/runtime.ts.",
    );
    expect(result.status).toBe(1);
  },
);

test("the runtime entry can construct the managed runtime", async () => {
  const result = await lintFixture(
    "apps/tv/src/runtime.ts",
    `import { ManagedRuntime } from "effect"; export const runtime = ManagedRuntime.make(layer);`,
  );
  expect(result.status, result.output).toBe(0);
});

test("TV code rejects a runner reached through a later alias", async () => {
  const result = await lintFixture(
    "apps/tv/src/modules/example/main.ts",
    `
      import { Effect } from "effect";

      export function read() { return api.runPromise(task); }

      const api = Effect;
    `,
  );
  expect(result.output).toContain("Run Effects only in the TV runtime entry or");
  expect(result.status).toBe(1);
});

test("runner aliases resolve in the scope where they are declared", async () => {
  const result = await lintFixture(
    "apps/tv/src/modules/example/main.ts",
    `
      import * as Fx from "effect";

      export function read(Fx: { task: unknown }) { return api.runPromise(Fx.task); }

      const { Effect: runner } = Fx;
      const api = runner;
    `,
  );
  expect(result.output).toContain("Run Effects only in the TV runtime entry or");
  expect(result.status).toBe(1);
});

test("a later local alias shadows an Effect alias in an outer scope", async () => {
  const result = await lintFixture(
    "apps/tv/src/modules/example/main.ts",
    `
      import { Effect } from "effect";

      export const api = Effect;

      export function render() {
        function read() { return api.runPromise(); }

        const api = { runPromise: () => Promise.resolve(1) };
        return read();
      }
    `,
  );
  expect(result.status, result.output).toBe(0);
});

test("alias cycles do not stop the lint run", async () => {
  const result = await lintFixture(
    "apps/tv/src/modules/example/main.ts",
    `
      export function read() { return api.runPromise(task); }

      const api = alias;
      const alias = api;
    `,
  );
  expect(result.status, result.output).toBe(0);
});

test.each([
  `import { ManagedRuntime } from "effect"; export const make = () => ManagedRuntime.make(layer);`,
  `import { make } from "effect/ManagedRuntime"; export const runtime = make(layer), another = make(layer);`,
])(
  "the runtime entry rejects anything beyond one module-scope factory call: %s",
  async (source) => {
    const result = await lintFixture("apps/tv/src/runtime.ts", source);
    expect(result.output).toContain("Create the TV managed runtime once at module scope.");
    expect(result.status).toBe(1);
  },
);

test.each([
  {
    path: "modules/example/main.ts",
    source: `import { runtime as tv } from "../../runtime.ts"; export const value = tv["runPromise"](task);`,
  },
  {
    path: "modules/example/query-options.ts",
    source: `import * as entry from "../../runtime.js"; export const options = { queryFn: () => entry.runtime.runFork(task) };`,
  },
  {
    path: "modules/weather/query-options/main.ts",
    source: `import { runtime } from "../../../runtime"; export const value = runtime.runSync(task);`,
  },
  {
    path: "modules/weather/query-options/main.ts",
    source: `import { runPromiseExit as execute } from "effect/Effect"; export const value = execute(task);`,
  },
  {
    path: "modules/example/main.ts",
    source: `import { Effect as Fx } from "effect"; const { runCallback: execute } = Fx; export const value = execute(task);`,
  },
  {
    path: "modules/example/main.ts",
    source: `export { runFork as execute } from "effect/Effect";`,
  },
  {
    path: "components/example.tsx",
    source: `import { runtime } from "../runtime"; export const value = runtime.runPromise(task);`,
  },
  {
    path: "modules/example/main.ts",
    source: `export const value = async () => { const { runtime: tv } = await import("../../runtime"); return tv.runPromise(task); };`,
  },
])(
  "TV code rejects runner access outside its boundary: $path $source",
  async ({ path, source }) => {
    const result = await lintFixture(`apps/tv/src/${path}`, source);
    expect(result.output).toContain("Run Effects only in the TV runtime entry or");
    expect(result.status).toBe(1);
  },
);

test.each([
  {
    path: "runtime.ts",
    source: `import { Effect } from "effect"; export const value = Effect.runSync(task);`,
  },
  {
    path: "modules/discovery/query-options/main.ts",
    source: `import { runtime as tv } from "../../../runtime"; export const options = { queryFn: ({ signal }) => tv.runPromise(task, { signal }) };`,
  },
  {
    path: "modules/weather/query-options/main.ts",
    source: `import { runPromiseExit as execute } from "effect/Effect"; export const options = { queryFn() { return execute(task); } };`,
  },
  {
    path: "modules/launcher/query-options/main.ts",
    source: `import { runtime } from "../../../runtime"; export const options = { mutationFn: () => runtime.runPromise(task) };`,
  },
  {
    path: "modules/example/main.ts",
    source: `import { Effect as Fx } from "effect"; export function render(Fx: { runSync(): number }) { return Fx.runSync(); }`,
  },
  {
    path: "modules/example/main.ts",
    source: `const runtime = { runPromise: () => Promise.resolve(1) }; export const value = runtime.runPromise();`,
  },
])(
  "TV code permits runner access at the right origin and boundary: $path $source",
  async ({ path, source }) => {
    const result = await lintFixture(`apps/tv/src/${path}`, source);
    expect(result.status, result.output).toBe(0);
  },
);

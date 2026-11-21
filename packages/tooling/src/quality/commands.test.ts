import { WorkspaceFixture } from "../testing/workspace";
import { afterAll, expect, test } from "bun:test";
// Bun has no temporary-directory, recursive removal or symlink API.
import { mkdir, mkdtemp, rm, rename } from "node:fs/promises";

const root = `${import.meta.dir}/../../../..`;
await mkdir("/tmp/opencode", { recursive: true });
const directory = await mkdtemp("/tmp/opencode/homescreen-quality-");
await WorkspaceFixture.prepare({ root: process.cwd(), destination: directory });
for (const file of [
  "package.json",
  "bun.lock",
  ".gitignore",
  ".oxfmtignore",
  ".oxfmtrc.json",
  ".oxlintrc.json",
  "packages/tsconfig/base.json",
  "tsconfig.json",
  "packages/tooling/tsconfig.json",
  "packages/tooling/tsconfig.browser-fixtures.json",
  "apps/tv/tsconfig.json",
  "apps/server/tsconfig.json",
  "tsconfig.tv.json",
  "apps/tv/tsconfig.tests.json",
  "packages/tooling/src/runtime.ts",
  "packages/tooling/src/typecheck.ts",
  "packages/tooling/src/lint/fallback.ts",
  "packages/tooling/src/lint/stable-client.ts",
  "packages/tooling/src/lint/component-style.ts",
  "packages/tooling/src/lint/query-input-object.ts",
  "packages/tooling/src/lint/feature-reads.ts",
  "packages/tooling/src/lint/lucide-icons.ts",
  "packages/tooling/src/lint/boundaries.ts",
]) {
  await Bun.write(`${directory}/${file}`, Bun.file(`${root}/${file}`));
}
afterAll(async () => {
  await rm(directory, { recursive: true, force: true });
});

async function command(script: string, ...args: string[]) {
  const child = Bun.spawn([Bun.which("bun") ?? "bun", "run", script, ...args], {
    cwd: directory,
    env: { ...process.env, CI: "true" },
    stdout: "pipe",
    stderr: "pipe",
    timeout: 25000,
  });
  const [stdout, stderr, exitCode] = await Promise.all([
    new Response(child.stdout).text(),
    new Response(child.stderr).text(),
    child.exited,
  ]);
  return { exitCode, output: stdout + stderr };
}

async function lint(text: string, diagnostic?: string) {
  await rm(`${directory}/packages/tooling/src/probe.tsx`, { force: true });
  await rm(`${directory}/packages/tooling/src/probe.test.tsx`, { force: true });
  await Bun.write(
    `${directory}/packages/tooling/src/probe${text.includes("bun:test") ? ".test" : ""}.tsx`,
    text,
  );
  const result = await command("lint");
  if (diagnostic) {
    expect(result.exitCode, result.output).not.toBe(0);
    expect(result.output).toContain(diagnostic);
  } else expect(result.exitCode, result.output).toBe(0);
}

test("real lint accepts native Preact and stable aliases", async () => {
  await lint(`import { useState as useValue, useEffect } from "preact/hooks";
import { QueryClient as Client, useQuery } from "@tanstack/preact-query";
const client = new Client();
interface AppProps { id: string }
export function App(props: AppProps) {
  const { id } = props;
  const [local] = useValue(() => new Client());
  const query = useQuery({ queryKey: ["item", id], queryFn: () => Promise.resolve(id) });
  useEffect(() => { console.log(id); }, [id]);
  return <button type="button">{query.data}{Boolean(local)}{Boolean(client)}</button>;
}`);
}, 30000);

const rejections = [
  [
    "invalid ARIA",
    'export function App() { return <button aria-invalid="not-valid">OK</button>; }',
    "aria-proptypes",
  ],
  [
    "duplicate JSX props",
    'export function App() { return <button id="a" id="b">OK</button>; }',
    "jsx-no-duplicate-props",
  ],
  [
    "mutation property order",
    'import { useMutation } from "@tanstack/preact-query"; export function useAction() { return useMutation({ mutationFn: () => Promise.resolve(1), onSettled: () => {}, onMutate: () => {} }); }',
    "mutation-property-order",
  ],
  [
    "infinite property order",
    'import { useInfiniteQuery } from "@tanstack/preact-query"; export function useItems() { return useInfiniteQuery({ queryKey: ["items"], getNextPageParam: () => 1, queryFn: () => Promise.resolve([1]), initialPageParam: 0 }); }',
    "infinite-query-property-order",
  ],
  [
    "unsupported query alias",
    'import { useQuery as read } from "@tanstack/preact-query"; export function useItem() { return read({ queryKey: ["item"], queryFn: () => Promise.resolve(1) }); }',
    "native-imports",
  ],
  [
    "unsupported effect alias",
    'import { useEffect as effect } from "preact/hooks"; export function App() { effect(() => {}, []); return null; }',
    "native-imports",
  ],
  ["explicit any", "export function unsafe(value: any) { return value; }", "no-explicit-any"],
  ["unsafe assignment", "export const value: string = JSON.parse('{}');", "no-unsafe-assignment"],
  ["unsafe call", "JSON.parse('{}')();", "no-unsafe-call"],
  ["unsafe member", "export const value = JSON.parse('{}').item;", "no-unsafe-member-access"],
  [
    "unsafe return",
    "export function value(): string { return JSON.parse('{}'); }",
    "no-unsafe-return",
  ],
  [
    "unsafe assertion",
    "export function value(input: unknown) { return input as string; }",
    "no-unsafe-type-assertion",
  ],
  ["non-null", "export function value(input?: string) { return input!; }", "no-non-null-assertion"],
  ["floating promise", "Promise.resolve(1);", "no-floating-promises"],
  [
    "misused promise",
    "export const value: () => void = async () => { await Promise.resolve(); };",
    "no-misused-promises",
  ],
  ["await thenable", "await 1;", "await-thenable"],
  [
    "exhaustive switch",
    'export function value(input: "a" | "b") { switch (input) { case "a": return 1; } }',
    "switch-exhaustiveness-check",
  ],
  [
    "return await",
    "export async function value() { try { return Promise.reject(new Error('bad')); } catch { return 1; } }",
    "return-await",
  ],
  [
    "hook order",
    'import { useState as useCounter } from "preact/hooks"; export function App({ ok }: {ok: boolean}) { if (ok) useCounter(0); return null; }',
    "rules-of-hooks",
  ],
  [
    "effect dependencies",
    'import { useEffect } from "preact/hooks"; export function App({ id }: {id: string}) { useEffect(() => console.log(id), []); return null; }',
    "exhaustive-deps",
  ],
  [
    "query key",
    'import { useQuery } from "@tanstack/preact-query"; export function useItem(id: string) { return useQuery({ queryKey: ["item"], queryFn: () => Promise.resolve(id) }); }',
    "exhaustive-deps",
  ],
  [
    "stable client",
    'import { QueryClient as Client } from "@tanstack/preact-query"; export function App() { return new Client(); }',
    "stable-client",
  ],
  [
    "void query",
    'import { useQuery as useRead } from "@tanstack/preact-query"; export function useItem() { return useRead({ queryKey: ["item"], queryFn: () => {} }); }',
    "no-void-query-fn",
  ],
  [
    "rest query",
    'import { useQuery } from "@tanstack/preact-query"; export function useItem() { const {data, ...rest} = useQuery({ queryKey: ["item"], queryFn: () => Promise.resolve(1) }); return {data, rest}; }',
    "no-rest-destructuring",
  ],
  [
    "unstable query dependencies",
    'import { useQuery } from "@tanstack/preact-query"; import { useEffect } from "preact/hooks"; export function App() { const result = useQuery({ queryKey: ["item"], queryFn: () => Promise.resolve(1) }); useEffect(() => console.log(result), [result]); return null; }',
    "no-unstable-deps",
  ],
  [
    "jsx key",
    "export function App() { return [1, 2].map(item => <button>{item}</button>); }",
    "jsx-key",
  ],
  [
    "index key",
    "export function App() { return [1, 2].map((item, index) => <button key={index}>{item}</button>); }",
    "no-array-index-key",
  ],
  [
    "safe HTML",
    'export function App() { return <div dangerouslySetInnerHTML={{__html: "bad"}} />; }',
    "no-danger",
  ],
  ["image alternative", 'export function App() { return <img src="a.png" />; }', "alt-text"],
  ["control name", "export function App() { return <button />; }", "control-has-associated-label"],
  [
    "keyboard alternative",
    "export function App() { return <div onClick={() => console.log(1)}>Click</div>; }",
    "click-events-have-key-events",
  ],
  [
    "tab index",
    "export function App() { return <button tabIndex={1}>OK</button>; }",
    "tabindex-no-positive",
  ],
  [
    "accumulator copy",
    "export function copy(items: string[]) { return items.reduce<Record<string, string>>((acc, item) => ({...acc, [item]: item}), {}); }",
    "no-accumulating-spread",
  ],
  [
    "focused Bun test",
    'import { test, expect } from "bun:test"; test.only("bad", () => { expect(1).toBe(1); });',
    "no-focused-tests",
  ],
  [
    "invalid Bun expectation",
    'import { test, expect } from "bun:test"; test("bad", () => { expect(1); });',
    "valid-expect",
  ],
  [
    "unawaited Bun assertion",
    'import { test, expect } from "bun:test"; test("bad", () => { expect(Promise.resolve(1)).resolves.toBe(1); });',
    "valid-expect",
  ],
  [
    "unused suppression",
    "// oxlint-disable-next-line no-debugger -- deliberate unused probe\nexport const value = 1;",
    "Unused oxlint-disable",
  ],
] as const;
for (const [name, text, diagnostic] of rejections) {
  test(`real lint rejects ${name}`, async () => {
    await lint(text, diagnostic);
  }, 30000);
}

test("classic complexity accepts 14 and rejects 15 in TS, TSX and tests", async () => {
  for (const file of ["ts", "tsx", "test.ts", "test.tsx"].flatMap((extension) => [
    `packages/tooling/src/complexity.${extension}`,
    `apps/tv/src/complexity.${extension}`,
  ])) {
    await rm(`${directory}/packages/tooling/src/probe.tsx`, { force: true });
    await rm(`${directory}/packages/tooling/src/probe.test.tsx`, { force: true });
    for (const branches of [13, 14]) {
      await Bun.write(
        `${directory}/${file}`,
        `export function branch(value: number) { ${Array.from({ length: branches }, (_, index) => `if (value === ${index}) return ${index};`).join("\n")} return -1; }`,
      );
      const result = await command("lint");
      expect(result.exitCode, result.output).toBe(branches === 13 ? 0 : 1);
      if (branches === 14) expect(result.output).toContain("complexity");
    }
    await rm(`${directory}/${file}`);
  }
}, 120000);

test("format, strict types, assertion failures and empty selection fail through package commands", async () => {
  await rm(`${directory}/packages/tooling/src/probe.tsx`, { force: true });
  await Bun.write(
    `${directory}/packages/tooling/src/types.ts`,
    'export const value: {optional?: string} = {optional: undefined}; export const index: string = ["a"][2];',
  );
  expect((await command("typecheck")).exitCode).not.toBe(0);
  expect((await command("format:check")).exitCode).not.toBe(0);
  expect((await command("format")).exitCode).toBe(0);
  expect((await command("format:check")).exitCode).toBe(0);
  await Bun.write(
    `${directory}/packages/tooling/src/fail.test.ts`,
    'import {test, expect} from "bun:test"; test("failure", () => { expect(1).toBe(2); });',
  );
  expect((await command("test", "packages/tooling/src/fail.test.ts")).exitCode).not.toBe(0);
  expect((await command("test", "does-not-exist")).exitCode).not.toBe(0);
  await rm(`${directory}/packages/tooling/src/fail.test.ts`);
  expect((await command("test")).exitCode).not.toBe(0);
}, 30000);

test("browser and TV programs cannot inherit Bun globals; browser typed rules still run", async () => {
  await rm(`${directory}/packages/tooling/src/types.ts`, { force: true });
  for (const file of ["apps/tv/src/environment.ts", "native/environment.ts"]) {
    await Bun.write(`${directory}/${file}`, 'export const file = Bun.file("secret");');
    const result = await command("typecheck");
    expect(result.exitCode, result.output).not.toBe(0);
    expect(result.output).toContain("Cannot find name 'Bun'");
    await rm(`${directory}/${file}`);
  }
  await Bun.write(
    `${directory}/apps/tv/src/environment.ts`,
    'export const value: string = JSON.parse("1");',
  );
  const result = await command("lint");
  expect(result.exitCode, result.output).not.toBe(0);
  expect(result.output).toContain("no-unsafe-assignment");
  await rm(`${directory}/apps/tv/src/environment.ts`);
}, 30000);

test("runtime beside-tests lint in CI without unrelated production programs", async () => {
  for (const owner of ["apps/tv/src", "apps/server/src", "packages/contracts/src"]) {
    const file = `${directory}/${owner}/environment.test.ts`;
    await Bun.write(
      file,
      'import {test, expect} from "bun:test"; test("boundary", () => { expect(1).toBe(1); });',
    );
    try {
      const result = await command("lint");
      expect(result.exitCode, result.output).toBe(0);
    } finally {
      await rm(file);
    }
  }
}, 30000);

test("real lint rejects direct and transitive boundary breaks and file cycles", async () => {
  const fixtures = [
    [
      new Map([
        [
          "apps/server/src/modules/home-status/main.ts",
          "export const HomeStatus = { prepare() { return { async read() { return Promise.resolve({ availability: 'unavailable' }); } }; } };",
        ],
      ]),
      "HomeStatus.prepare returns behavior",
    ],
    [
      new Map([
        [
          "apps/tv/src/modules/launcher/main.ts",
          "export const Launcher = {}; const secret = 1; export { secret };",
        ],
      ]),
      "interface object",
    ],
    [new Map([["apps/tv/src/node.ts", 'import "fs";']]), "runtime boundary"],
    [
      new Map([
        ["apps/tv/src/App.ts", 'import "./modules/launcher/private";'],
        ["apps/tv/src/modules/launcher/private.ts", "export const privateValue = 1;"],
      ]),
      "private module",
    ],
    [
      new Map([
        ["apps/tv/src/components/button.ts", 'import "../lib/bridge";'],
        ["apps/tv/src/lib/bridge.ts", 'import "@homescreen/server/testing/tls";'],
        ["apps/server/src/secret.ts", "export const secret = 1;"],
      ]),
      "primitive dependency",
    ],
    [
      new Map([
        [
          "apps/tv/src/cycle-a.ts",
          'import { b } from "./cycle-b"; export function a(): number { return b(); }',
        ],
        [
          "apps/tv/src/cycle-b.ts",
          'import { a } from "./cycle-a"; export function b(): number { return a(); }',
        ],
      ]),
      "no-cycle",
    ],
  ] as const;
  for (const [files, diagnostic] of fixtures) {
    for (const [file, text] of files) await Bun.write(`${directory}/${file}`, text);
    const result = await command("lint");
    expect(result.exitCode, result.output).not.toBe(0);
    expect(result.output).toContain(diagnostic);
    for (const file of files.keys()) await rm(`${directory}/${file}`);
  }
}, 30000);

test("real lint accepts public entries, private relatives, direct components and lib imports", async () => {
  const files = new Map([
    [
      "apps/tv/src/modules/launcher/main.ts",
      'import { read } from "./private"; export const Launcher = { read };',
    ],
    [
      "apps/tv/src/modules/launcher/private.ts",
      'import { value } from "../../lib/value"; export function read() { return value; } export const valueCopy = value;',
    ],
    ["apps/tv/src/lib/value.ts", "export const value = 1;"],
    ["apps/tv/src/components/button.ts", "export function button() { return 1; }"],
    [
      "apps/tv/src/components/button.test.ts",
      'import {test, expect} from "bun:test"; import {button} from "./button"; test("button", () => {expect(button()).toBe(1);});',
    ],
    [
      "apps/tv/src/App.ts",
      'import { Launcher } from "./modules/launcher/main"; import { button } from "./components/button"; import { value } from "./lib/value"; console.log(Launcher, button(), value);',
    ],
  ]);
  for (const [file, text] of files) await Bun.write(`${directory}/${file}`, text);
  const result = await command("lint");
  expect(result.exitCode, result.output).toBe(0);
  expect((await command("typecheck")).exitCode).toBe(0);
  for (const file of files.keys()) await rm(`${directory}/${file}`);
}, 30000);

test("package test isolates globals and focused selection does not run a sibling", async () => {
  const body =
    'import {test, expect} from "bun:test"; globalThis.leak = (globalThis.leak ?? 0) + 1; test("isolation", () => {expect(globalThis.leak).toBe(1);});';
  await Bun.write(`${directory}/packages/tooling/src/first.test.ts`, body);
  await Bun.write(`${directory}/packages/tooling/src/second.test.ts`, body);
  expect((await command("test")).exitCode).toBe(0);
  await Bun.write(
    `${directory}/packages/tooling/src/second.test.ts`,
    'throw new Error("must not run");',
  );
  expect((await command("test", "packages/tooling/src/first.test.ts")).exitCode).toBe(0);
  await rm(`${directory}/packages/tooling/src/first.test.ts`);
  await rm(`${directory}/packages/tooling/src/second.test.ts`);
}, 30000);

test("missing lint tools fail rather than downloading or skipping", async () => {
  await rename(
    `${directory}/packages/tooling/node_modules`,
    `${directory}/packages/tooling/missing-dependencies`,
  );
  const child = Bun.spawn([process.execPath, "run", "lint"], {
    cwd: directory,
    env: { ...process.env, PATH: "/nonexistent" },
    stdout: "pipe",
    stderr: "pipe",
    timeout: 10000,
  });
  const [stdout, stderr, exit] = await Promise.all([
    new Response(child.stdout).text(),
    new Response(child.stderr).text(),
    child.exited,
  ]);
  await rename(
    `${directory}/packages/tooling/missing-dependencies`,
    `${directory}/packages/tooling/node_modules`,
  );
  expect(exit, stdout + stderr).not.toBe(0);
});

test("runtime guard refuses a missing lockfile even when frozen install would resolve dependencies", async () => {
  await rm(`${directory}/bun.lock`);
  const result = await command("packages/tooling/src/runtime.ts");
  expect(result.exitCode, result.output).not.toBe(0);
  expect(result.output).toContain("bun.lock");
  await Bun.write(`${directory}/bun.lock`, Bun.file(`${root}/bun.lock`));
});

test("runtime browser fixture modules and beside-tests receive strict type checks", async () => {
  const fixture = `${directory}/packages/tooling/src/testing/fixtures/quality-probe.ts`;
  const beside = `${directory}/packages/tooling/src/testing/fixtures/quality-probe.test.ts`;
  try {
    await Bun.write(fixture, "export const value: string = 123;\n");
    const rejected = await command("typecheck");
    expect(rejected.exitCode, rejected.output).not.toBe(0);
    expect(rejected.output).toContain("quality-probe.ts");
    await Bun.write(fixture, "export const value: string = 'valid';\n");
    await Bun.write(beside, "export const value: string = 123;\n");
    const rejectedTest = await command("typecheck");
    expect(rejectedTest.exitCode, rejectedTest.output).not.toBe(0);
    expect(rejectedTest.output).toContain("quality-probe.test.ts");
    await Bun.write(beside, "export const value: string = 'valid';\n");
    expect((await command("typecheck")).exitCode).toBe(0);
  } finally {
    await rm(fixture, { force: true });
    await rm(beside, { force: true });
  }
}, 30000);

test("runtime fixture quality includes executable files but excludes historical invalid data", async () => {
  const fixture = `${directory}/packages/tooling/src/testing/fixtures/quality-probe.ts`;
  const historical = `${directory}/packages/tooling/src/lint/fixtures/historical.ts`;
  const data = `${directory}/packages/tooling/src/testing/fixtures/invalid.data.ts`;
  try {
    await Bun.write(historical, "intentionally invalid historical syntax !!");
    await Bun.write(data, "intentionally invalid fixture data !!");
    await Bun.write(fixture, "export const value = 1;\n");
    expect((await command("typecheck")).exitCode).toBe(0);
    const accepted = await command("lint");
    expect(accepted.exitCode, accepted.output).toBe(0);
    await Bun.write(fixture, "export const value:any = 1;\n");
    const denied = await command("lint");
    expect(denied.exitCode, denied.output).not.toBe(0);
    expect(denied.output).toContain("no-explicit-any");
    await Bun.write(
      fixture,
      'import { useState } from "preact/hooks"; export function useBad(flag: boolean) { if (flag) useState(1); }',
    );
    const fallback = await command("lint");
    expect(fallback.exitCode, fallback.output).not.toBe(0);
    expect(fallback.output).toContain("rules-of-hooks");
    await Bun.write(fixture, "export const value={a:1,b:2};");
    expect((await command("format:check")).exitCode).not.toBe(0);
    const formatted = await command("format");
    expect(formatted.exitCode, formatted.output).toBe(0);
    expect((await command("format:check")).exitCode).toBe(0);
  } finally {
    for (const file of [fixture, historical, data]) await rm(file, { force: true });
  }
}, 30000);

test("runtime fixture assertions are accepted without weakening expect validation or beside-tests", async () => {
  const folder = `${directory}/packages/tooling/src/testing/fixtures`;
  const good = `${folder}/quality-probe.ts`;
  try {
    await Bun.write(
      good,
      'import { expect } from "bun:test"; export const scenarios = [{ run() { expect(1).toBe(1); } }];',
    );
    const accepted = await command("lint");
    expect(accepted.exitCode, accepted.output).toBe(0);
    await Bun.write(
      good,
      'import { expect } from "bun:test"; export const scenarios = [{ run() { expect(1); } }];',
    );
    const invalid = await command("lint");
    expect(invalid.exitCode, invalid.output).not.toBe(0);
    expect(invalid.output).toContain("valid-expect");
    await rm(good);
    for (const name of [
      "quality-probe.test.ts",
      "quality-probe.helper.ts",
      "Bad.ts",
      "bad_name.ts",
      "bad--name.ts",
      "bad-.ts",
    ]) {
      const path = `${folder}/${name}`;
      await Bun.write(path, 'import { expect } from "bun:test"; expect(1).toBe(1);');
      const rejected = await command("lint");
      expect(rejected.exitCode, rejected.output).not.toBe(0);
      expect(rejected.output).toContain("no-standalone-expect");
      await rm(path);
    }
  } finally {
    for (const name of [
      "quality-probe.ts",
      "quality-probe.test.ts",
      "quality-probe.helper.ts",
      "Bad.ts",
      "bad_name.ts",
      "bad--name.ts",
      "bad-.ts",
    ])
      await rm(`${folder}/${name}`, { force: true });
  }
}, 30000);

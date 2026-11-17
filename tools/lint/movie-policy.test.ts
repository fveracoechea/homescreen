import { afterAll, expect, test } from "bun:test";
// Bun has no temporary-directory, canonical-path, symlink or recursive-removal API.
import { mkdtemp, realpath, rm, symlink } from "node:fs/promises";

const root = `${import.meta.dir}/../..`;
const directory = await mkdtemp("/tmp/opencode/movie-policy-");
await symlink(await realpath(`${root}/node_modules`), `${directory}/node_modules`, "dir");
for (const file of [
  "package.json",
  ".oxlintrc.json",
  "tsconfig.base.json",
  "tsconfig.json",
  "tsconfig.tools.json",
  "tsconfig.browser.json",
])
  await Bun.write(`${directory}/${file}`, Bun.file(`${root}/${file}`));
for await (const file of new Bun.Glob("*.ts").scan(`${root}/tools/lint`)) {
  if (!file.endsWith(".test.ts"))
    await Bun.write(`${directory}/tools/lint/${file}`, Bun.file(`${root}/tools/lint/${file}`));
}
afterAll(async () => {
  await rm(directory, { recursive: true, force: true });
});

async function lint(files: ReadonlyMap<string, string>, diagnostic?: string) {
  await rm(`${directory}/src`, { recursive: true, force: true });
  for (const [path, content] of files) await Bun.write(`${directory}/${path}`, content);
  const child = Bun.spawn([process.execPath, "--no-env-file", "run", "lint"], {
    cwd: directory,
    stdout: "pipe",
    stderr: "pipe",
    timeout: 15000,
  });
  const [stdout, stderr, exit] = await Promise.all([
    new Response(child.stdout).text(),
    new Response(child.stderr).text(),
    child.exited,
  ]);
  const output = stdout + stderr;
  expect(child.signalCode, output).toBeNull();
  if (diagnostic) {
    expect(exit, output).not.toBe(0);
    expect(output).toContain(diagnostic);
  } else expect(exit, output).toBe(0);
}

test("the configured lint command accepts inferred select and rejects non-object data-source helpers", async () => {
  const file = "src/modules/movie/query-options/probe.ts";
  const types = "interface Input<T> { id: number; select?: (data: string) => T }\n";
  await lint(
    new Map([
      [
        file,
        types +
          "export function details<T = string>(input: Input<T>) { const {id, select} = input; return {id, select}; }",
      ],
    ]),
  );
  for (const code of [
    "export function details(id: number) { return id; }",
    "export function details(input?: Input<string>) { return input; }",
    "export function details(input: Input<string> = {id: 1}) { const {id} = input; return id; }",
    "export function details(input: Input<string>, other: string) { const {id} = input; return {id,other}; }",
    "export function details(input: Input<string>) { return input.id; }",
    "export const details = (input: Input<string>) => input.id;",
    "export const options = { details(id: number) { return id; } };",
    "function read(id: number) { return id; } export {read as details};",
  ])
    await lint(new Map([[file, types + code]]), "query-input-object");
}, 120000);

test("list generated schemas permit native loose objects and verified optional body composition only", async () => {
  const wire = "src/modules/media-api/generated/list-probe.generated.ts";
  const registration = "src/modules/media-api/generated/list-probe.registration.generated.ts";
  const files = new Map([
    ["src/modules/media-api/unverified.ts", "export const Body = {optional(){return 1;}};"],
    [
      wire,
      'import {z} from "zod"; export const Body = z.strictObject({note:z.string()}); export const Header = z.object({"x-trace":z.string()}); export const Output = z.looseObject({});',
    ],
    [
      registration,
      'import {Body,Header} from "./list-probe.generated"; export const operation={input:Body.optional(),headers:Header.loose()};',
    ],
  ]);
  await lint(files);
  for (const code of [
    "const Body = {optional(){return 1;}}; export const operation={input:Body.optional()};",
    'import {Body} from "./list-probe.generated"; export const operation={input:Body.transform(value=>value)};',
    'import {Body} from "./list-probe.generated"; export const operation={input:Body.refine(()=>true)};',
    'import {Body} from "../unverified"; export const operation={input:Body.optional()};',
  ])
    await lint(new Map([...files, [registration, code]]), "pure generated");
  await lint(
    new Map([
      ...files,
      [
        wire,
        "export const Body = {optional(){return 1;}}; export const Header={loose(){return 1;}};",
      ],
    ]),
    "pure generated",
  );
}, 120000);

test("Lists uses the existing one-object generic select guard through the configured command", async () => {
  const file = "src/modules/lists/query-options/probe.ts";
  const types = "interface Input<T>{id:number;select?:(data:string)=>T}\n";
  await lint(
    new Map([
      [
        file,
        types +
          "export function details<T=string>(input:Input<T>){const {id,select}=input;return {id,select};}",
      ],
    ]),
  );
  await lint(
    new Map([
      [file, types + "export function details<T=string>(input?:Input<T>){return input;}\n"],
    ]),
    "query-input-object",
  );
});

test("the configured command permits named Suspense aliases but still rejects mixed compat APIs", async () => {
  await lint(
    new Map([
      [
        "src/probe.ts",
        'import {Suspense as Section, useSyncExternalStore as useStore} from "preact/compat"; export const allowed = {Section, useStore};',
      ],
    ]),
  );
  await lint(
    new Map([
      [
        "src/probe.ts",
        'import {Suspense, render} from "preact/compat"; export const forbidden = {Suspense, render};',
      ],
    ]),
    "mixed renderer",
  );
});

test("the configured command checks generated purity, private imports and mock entry isolation", async () => {
  const generated = "src/modules/media-api/generated/probe.generated.ts";
  const schemas = "src/modules/media-api/schemas.ts";
  const valid = new Map([
    [generated, 'import {z} from "zod"; export const wire = z.object({title:z.string()});'],
    [schemas, 'import {wire} from "./generated/probe.generated"; export const Schemas = {wire};'],
  ]);
  await lint(valid);
  await lint(
    new Map([...valid, [schemas, 'export const Schemas = fetch("https://example.invalid");']]),
    "pure generated",
  );
  await lint(
    new Map([
      ...valid,
      [
        "src/probe.ts",
        'import {wire} from "./modules/media-api/generated/probe.generated"; export const bad = wire;',
      ],
    ]),
    "private module",
  );
  await lint(
    new Map([...valid, [generated, 'export const wire = fetch("https://example.invalid");']]),
    "pure generated",
  );
  await lint(
    new Map([
      ...valid,
      [generated, 'import {z} from "zod"; export const wire = z.config({jitless:true});'],
    ]),
    "pure generated",
  );
  await lint(
    new Map([
      ["src/modules/movie/query-options/main.ts", "export const QueryOptions = {};"],
      ["src/modules/movie/query-options/private.ts", "export const privateValue = 1;"],
      [
        "src/modules/movie/ui/probe.ts",
        'import {privateValue} from "../query-options/private"; export const bad = privateValue;',
      ],
    ]),
    "private sub-module",
  );
  await lint(
    new Map([
      ["src/main.tsx", 'import "./development/wire";'],
      [
        "src/development/wire.ts",
        'import {getResponse} from "msw"; export const wire = getResponse;',
      ],
    ]),
    "mock development",
  );
  await lint(
    new Map([
      [
        "src/modules/movie/ui/probe.ts",
        'import {createFetch} from "@better-fetch/fetch"; export const client = createFetch();',
      ],
    ]),
    "restricted media transport",
  );
  await lint(
    new Map([
      [
        "src/modules/movie/ui/probe.ts",
        'export const read = fetch("https://api.themoviedb.org/3/movie/11");',
      ],
    ]),
    "restricted media transport",
  );
}, 120000);

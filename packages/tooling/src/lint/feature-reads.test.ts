import { WorkspaceFixture } from "../testing/workspace";
import { afterAll, expect, test } from "bun:test";
// Bun has no temporary-directory, symlink or recursive-removal API.
import { mkdtemp, rm } from "node:fs/promises";

const root = `${import.meta.dir}/../../../..`;
const directory = await mkdtemp("/tmp/opencode/movie-reads-");
await WorkspaceFixture.prepare({ root: process.cwd(), destination: directory });
for (const file of [
  "package.json",
  ".oxlintrc.json",
  "packages/tsconfig/base.json",
  "tsconfig.json",
  "packages/tooling/tsconfig.json",
  "apps/tv/tsconfig.json",
])
  await Bun.write(`${directory}/${file}`, Bun.file(`${root}/${file}`));
for await (const file of new Bun.Glob("*.ts").scan(`${root}/packages/tooling/src/lint`)) {
  if (!file.endsWith(".test.ts"))
    await Bun.write(
      `${directory}/packages/tooling/src/lint/${file}`,
      Bun.file(`${root}/packages/tooling/src/lint/${file}`),
    );
}
afterAll(async () => {
  await rm(directory, { recursive: true, force: true });
});

async function lint(code: string, diagnostic?: string, feature = "movie") {
  await rm(`${directory}/apps/tv/src`, { recursive: true, force: true });
  await Bun.write(`${directory}/apps/tv/src/modules/${feature}/ui/settings.tsx`, code);
  const child = Bun.spawn([process.execPath, "run", "lint"], {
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

const source = `
interface Props { source: { $: { details: (input: {id: number}) => {queryKey: string[]; queryFn: () => Promise<string>} } } }
`;

test("TV UI accepts public aliased suspense reads and rejects raw or non-suspending reads", async () => {
  await lint(
    `import {useSuspenseQuery as useTvRead} from "@tanstack/preact-query";
${source}
export function Reader(props:Props){const {source}=props;const shared=source.$.details({id:1399});return useTvRead(shared).data;}`,
    undefined,
    "tv",
  );
  await lint(
    `import {useSuspenseQuery as useTvRead} from "@tanstack/preact-query";
export function Reader(){const raw={queryKey:["tv"],queryFn:()=>Promise.resolve("name")};const alias=raw;return useTvRead(alias).data;}`,
    "feature-query-options",
    "tv",
  );
  await lint(
    `import {useQuery as useTvRead} from "@tanstack/preact-query";
${source}
export function Reader(props:Props){const {source}=props;return useTvRead(source.$.details({id:1399})).data;}`,
    "suspense-read-default",
    "tv",
  );
}, 60000);

test("actual lint rejects raw feature query options rather than public data sources", async () => {
  await lint(
    `import {useSuspenseQuery} from "@tanstack/preact-query";
export function Reader() { const result = useSuspenseQuery({queryKey:["movie"],queryFn:()=>Promise.resolve("title")}); return result.data; }`,
    "feature-query-options",
  );
});

test("actual lint rejects raw imperative warming in feature UI", async () => {
  await lint(
    `import {QueryClient} from "@tanstack/preact-query";
const client = new QueryClient();
export function warm() { return client.query({queryKey:["movie"],queryFn:()=>Promise.resolve("title")}); }`,
    "feature-query-options",
  );
});

test("actual lint accepts public options aliases and imperative warming with a named suspense alias", async () => {
  await lint(`import {useSuspenseQuery as useMovieRead, QueryClient} from "@tanstack/preact-query";
${source}
const client = new QueryClient();
export function Reader(props: Props) { const {source} = props; const options = source.$.details({id:11}); const shared = options; const result = useMovieRead(shared); return result.data; }
export function warm(input: Props) { const {source} = input; return client.query(source.$.details({id:11})); }`);
});

test("actual lint rejects aliased raw options and non-suspending read imports", async () => {
  await lint(
    `import {useSuspenseQuery as useMovieRead} from "@tanstack/preact-query";
export function Reader() { const raw = {queryKey:["movie"],queryFn:()=>Promise.resolve("title")}; const alias = raw; return useMovieRead(alias).data; }`,
    "feature-query-options",
  );
  await lint(
    `import {useQuery as useMovieRead} from "@tanstack/preact-query";
${source}
export function Reader(props: Props) { const {source} = props; return useMovieRead(source.$.details({id:11})).data; }`,
    "suspense-read-default",
  );
  await lint(
    `import {queryOptions as options} from "@tanstack/preact-query";
export const raw = options({queryKey:["movie"],queryFn:()=>Promise.resolve("title")});`,
    "feature-query-options",
  );
}, 30000);

test("actual lint preserves the narrow HomeControl settings exception", async () => {
  await lint(
    `import {useQuery} from "@tanstack/preact-query";
interface Props { scope: {options: {queryKey: string[]; queryFn: () => Promise<string>}} }
export function Settings(props: Props) { const {scope} = props; return useQuery(scope.options).data; }`,
    undefined,
    "home-control",
  );
});

test("actual lint accepts public parallel suspense reads and rejects an aliased non-suspending collection", async () => {
  await lint(`import {useSuspenseQueries as useMovieReads} from "@tanstack/preact-query";
${source}
export function Reader(props: Props) { const {source} = props; const shared = [source.$.details({id:11})]; const options = {queries:shared}; return useMovieReads(options)[0]?.data; }`);
  await lint(
    `import {useQueries as useMovieReads} from "@tanstack/preact-query";
${source}
export function Reader(props: Props) { const {source} = props; return useMovieReads({queries:[source.$.details({id:11})]})[0]?.data; }`,
    "suspense-read-default",
  );
}, 30000);

test("actual lint retains hook naming and native namespace restrictions", async () => {
  await lint(
    `import {useSuspenseQuery as readMovie} from "@tanstack/preact-query";
export const forbidden = readMovie;`,
    "native-imports",
  );
  await lint(
    `import * as Query from "@tanstack/preact-query";
export const forbidden = Query;`,
    "native-imports",
  );
  await lint(
    `import {useEffect as useSideEffect} from "preact/hooks";
export const forbidden = useSideEffect;`,
    "native-imports",
  );
}, 30000);

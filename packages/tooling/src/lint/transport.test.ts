import { WorkspaceFixture } from "../testing/workspace";
import { afterAll, expect, test } from "bun:test";
// Bun has no temporary-directory, canonical-path, symlink or recursive-removal API.
import { mkdtemp, rm } from "node:fs/promises";

const root = `${import.meta.dir}/../../../..`;
const directory = await mkdtemp("/tmp/opencode/favorites-transport-");
await WorkspaceFixture.prepare({ root: process.cwd(), destination: directory });
for (const file of [
  "package.json",
  ".oxlintrc.json",
  "packages/tsconfig/base.json",
  "tsconfig.json",
  "packages/tooling/tsconfig.json",
  "apps/tv/tsconfig.json",
  "apps/server/tsconfig.json",
])
  await Bun.write(`${directory}/${file}`, Bun.file(`${root}/${file}`));
for await (const file of new Bun.Glob("*.ts").scan(`${root}/packages/tooling/src/lint`))
  if (!file.endsWith(".test.ts"))
    await Bun.write(
      `${directory}/packages/tooling/src/lint/${file}`,
      Bun.file(`${root}/packages/tooling/src/lint/${file}`),
    );
afterAll(async () => {
  await rm(directory, { recursive: true, force: true });
});

async function lint(path: string, code: string, diagnostic?: string) {
  await rm(`${directory}/apps/tv/src`, { recursive: true, force: true });
  await rm(`${directory}/apps/server/src`, { recursive: true, force: true });
  await Bun.write(`${directory}/${path}`, code);
  const child = Bun.spawn([process.execPath, "--no-env-file", "run", "lint"], {
    cwd: directory,
    stdout: "pipe",
    stderr: "pipe",
    timeout: 15000,
  });
  const [out, err, exit] = await Promise.all([
    new Response(child.stdout).text(),
    new Response(child.stderr).text(),
    child.exited,
  ]);
  expect(child.signalCode, out + err).toBeNull();
  expect(exit, out + err).toBe(diagnostic ? 1 : 0);
  if (diagnostic) expect(out + err).toContain(diagnostic);
}

test("actual lint rejects raw request aliases in movie but preserves other HTTP owners", async () => {
  const alias =
    'const send = globalThis.fetch; export const request = () => send("/3/account/favorites");';
  await lint("apps/tv/src/modules/movie/probe.ts", alias, "restricted media transport");
  await lint("apps/tv/src/probe.ts", alias, "restricted media transport");
  for (const owner of [
    "apps/tv/src/modules/media-api/probe.ts",
    "apps/tv/src/modules/home-control/probe.ts",
    "apps/server/src/probe.ts",
  ])
    await lint(owner, alias);
  for (const owner of [
    "apps/tv/src/modules/media-api/probe.ts",
    "apps/tv/src/modules/home-control/probe.ts",
    "apps/server/src/probe.ts",
  ])
    await lint(
      owner,
      'import {createFetch as createHttp} from "@better-fetch/fetch"; export const transport = createHttp();',
    );
  await lint(
    "apps/tv/src/modules/movie/probe.ts",
    'export const request = () => fetch("/4/account/mock/movie/favorites");',
    "restricted media transport",
  );
  await lint(
    "apps/tv/src/modules/movie/probe.ts",
    'import {createFetch as createHttp} from "@better-fetch/fetch"; export const transport = createHttp();',
    "restricted media transport",
  );
  await lint(
    "apps/tv/src/modules/movie/probe.ts",
    'import * as Http from "@better-fetch/fetch"; export const transport = Http.createFetch();',
    "restricted media transport",
  );
  await lint(
    "apps/tv/src/modules/movie/probe.ts",
    'export const transport = () => import("@better-fetch/fetch");',
    "restricted media transport",
  );
}, 120000);

import { afterAll, expect, test } from "bun:test";
// Bun has no temporary-directory or recursive-removal API.
import { mkdtemp, rm } from "node:fs/promises";
import { WorkspaceFixture } from "../testing/workspace";

const directory = await mkdtemp("/tmp/opencode/tmdb-ownership-");
await WorkspaceFixture.prepare({ root: process.cwd(), destination: directory });
await Bun.write(`${directory}/package.json`, Bun.file("package.json"));
for await (const file of new Bun.Glob("*.ts").scan(import.meta.dir))
  if (!file.endsWith(".test.ts"))
    await Bun.write(
      `${directory}/packages/tooling/src/lint/${file}`,
      Bun.file(`${import.meta.dir}/${file}`),
    );
afterAll(async () => {
  await rm(directory, { recursive: true, force: true });
});

async function lint(file: string, source: string, diagnostic?: string) {
  await rm(`${directory}/apps/server/src`, { recursive: true, force: true });
  await Bun.write(
    `${directory}/apps/server/src/modules/http/main.ts`,
    Bun.file("apps/server/src/modules/http/main.ts"),
  );
  await Bun.write(`${directory}/apps/server/src/${file}`, source);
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
  expect(child.signalCode, stdout + stderr).toBeNull();
  expect(exit, stdout + stderr).toBe(diagnostic ? 1 : 0);
  if (diagnostic) expect(stdout + stderr).toContain(diagnostic);
}

test("actual lint rejects mixed TMDB and owned registry composition", async () => {
  await lint(
    "lib/registry.ts",
    `import {createSchema as register} from "@better-fetch/fetch";
import {mediaRoutes as movies} from "@homescreen/contracts/media-catalog/generated/schemas";
import {statusRoutes as status} from "@homescreen/contracts/home-status/schemas";
const routes={...movies,...status};
export const registry=register(routes,{strict:true});`,
    "mixed-source TMDB registry",
  );
}, 30000);

test("actual lint rejects mixed registration spreads even in the TMDB owner", async () => {
  await lint(
    "modules/tmdb/main.ts",
    `import {v4AccountMovieRecommendations as movies} from "@homescreen/contracts/media-recommendations/schemas";
import {statusRoutes as household} from "@homescreen/contracts/home-status/schemas";
const registry={...movies,...household};
export const Tmdb={registry};`,
    "mixed-source TMDB registry",
  );
}, 30000);

test("actual lint rejects TMDB client construction outside its capability, including aliases", async () => {
  for (const source of [
    `import {createFetch as configure,createSchema as register} from "@better-fetch/fetch";
import {mediaRoutes as movies} from "@homescreen/contracts/media-catalog/generated/schemas";
const schema=register(movies,{strict:true});
export const client=configure({schema});`,
    `import * as Better from "@better-fetch/fetch";
import * as Wire from "@homescreen/contracts/media-recommendations/schemas";
export const client=Better.createFetch({schema:Better.createSchema(Wire.v4AccountMovieRecommendations,{strict:true})});`,
    `import {createFetch,createSchema} from "@better-fetch/fetch";
import {mediaRoutes} from "@homescreen/contracts/media-catalog/generated/schemas";
export function request(){const schema=createSchema(mediaRoutes,{strict:true});const client=createFetch({schema});return client("@get/3/movie/popular",{query:{}});}`,
  ])
    await lint("modules/recommendations/client.ts", source, "TMDB execution belongs to Tmdb");
}, 60000);

test("actual lint rejects hand-built TMDB execution and mixed registration literals", async () => {
  await lint(
    "modules/media-catalog/client.ts",
    `import {createFetch} from "@better-fetch/fetch";
const origin="https://api.themoviedb.org";
export const client=createFetch({baseURL:origin});`,
    "TMDB execution belongs to Tmdb",
  );
  await lint(
    "lib/registry.ts",
    `import {createSchema} from "@better-fetch/fetch";
import {z} from "zod";
export const registry=createSchema({"@get/3/movie/popular":{output:z.object({})},"@get/health":{output:z.object({})}},{strict:true});`,
    "mixed-source TMDB registry",
  );
}, 60000);

test("actual lint rejects displaced bounded TMDB transport construction", async () => {
  await lint(
    "modules/media-catalog/transport.ts",
    `import {Http as Bounded} from "../http/main";
export const transport=Bounded.createTransport({origin:"https://api.themoviedb.org",totalMs:5000,bodyMs:3000,maxSuccessBytes:1024});`,
    "TMDB execution belongs to Tmdb",
  );
}, 30000);

test("the execution allowance is exact, not the entire TMDB module", async () => {
  await lint(
    "modules/tmdb/extra.ts",
    `import {createFetch} from "@better-fetch/fetch";
export const client=createFetch({baseURL:"https://api.themoviedb.org"});`,
    "TMDB execution belongs to Tmdb",
  );
}, 30000);

test("actual lint accepts source-specific household, owned and bounded HTTP adapters", async () => {
  for (const [file, source] of [
    [
      "modules/home-status/client.ts",
      `import {createFetch,createSchema} from "@better-fetch/fetch";
import {statusRoutes} from "@homescreen/contracts/home-status/schemas";
export const client=createFetch({schema:createSchema(statusRoutes,{strict:true})});`,
    ],
    [
      "modules/actions/client.ts",
      `import * as Better from "@better-fetch/fetch";
import {z} from "zod";
export const client=Better.createFetch({schema:Better.createSchema({"@post/api/services/input_button/press":{output:z.tuple([])}},{strict:true})});`,
    ],
    [
      "modules/http/adapter.ts",
      `import {createFetch} from "@better-fetch/fetch";
export const client=createFetch({baseURL:"https://household.invalid",customFetchImpl:globalThis.fetch});`,
    ],
    [
      "modules/home-status/transport.ts",
      `import {Http} from "../http/main";
export const transport=Http.createTransport({origin:"https://household.invalid"});`,
    ],
    [
      "modules/media-catalog/normalize.ts",
      `import {FilmResponse} from "@homescreen/contracts/media-catalog/generated/schemas";
export const normalize=(input:unknown)=>FilmResponse.parse(input);`,
    ],
    [
      "modules/media-catalog/types.ts",
      `import type {FilmResponse} from "@homescreen/contracts/media-catalog/generated/schemas";
import {createFetch} from "@better-fetch/fetch";
export type ResponseSchema=typeof FilmResponse;
export const client=createFetch({baseURL:"https://household.invalid"});`,
    ],
    [
      "modules/tmdb/main.ts",
      `import {createFetch,createSchema} from "@better-fetch/fetch";
import {mediaRoutes} from "@homescreen/contracts/media-catalog/generated/schemas";
import {v4AccountMovieRecommendations} from "@homescreen/contracts/media-recommendations/schemas";
const client=createFetch({schema:createSchema({...mediaRoutes,...v4AccountMovieRecommendations},{strict:true})});
export const Tmdb={request(){return client("@get/3/movie/popular",{query:{}});}};`,
    ],
  ] as const)
    await lint(file, source);
}, 120000);

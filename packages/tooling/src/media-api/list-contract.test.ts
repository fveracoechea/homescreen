import { WorkspaceFixture } from "../testing/workspace";
import { expect, test } from "bun:test";
// Bun has no temporary-directory, canonical-path, symlink or recursive-removal API.
import { mkdtemp, rm } from "node:fs/promises";

test("actual generated optional bodies and declared lowercase headers preserve central authorization", async () => {
  const directory = await mkdtemp("/tmp/opencode/list-contract-");
  try {
    await WorkspaceFixture.prepare({ root: process.cwd(), destination: directory });
    for (const file of [
      "package.json",
      ".oxfmtrc.json",
      "packages/tooling/src/media-api/generate.ts",
      "packages/tooling/src/media-api/operation-model.ts",
      "packages/tooling/src/media-api/live-contracts.ts",
      "apps/tv/src/modules/media-api/schemas.ts",
      ...Array.from(new Bun.Glob("packages/tooling/src/media-api/pinned/*").scanSync()),
    ])
      await Bun.write(`${directory}/${file}`, Bun.file(file));
    const schema = { type: "object", properties: { note: { type: "string" } }, required: ["note"] };
    const response = { "200": { description: "ok", content: { "application/json": { schema } } } };
    const parameter = { in: "path", name: "list_id", required: true, schema: { type: "integer" } };
    await Bun.write(
      `${directory}/contract.json`,
      JSON.stringify({
        openapi: "3.0.3",
        info: { title: "List location probe", version: "1" },
        paths: {
          "/4/list/{list_id}": {
            get: { operationId: "list-details", parameters: [parameter], responses: response },
          },
          "/4/list/{list_id}/items": {
            post: {
              operationId: "list-add-items",
              parameters: [
                parameter,
                { in: "header", name: "X-Trace", required: true, schema: { type: "string" } },
              ],
              requestBody: { required: false, content: { "application/json": { schema } } },
              responses: response,
            },
          },
        },
      }),
    );
    const generated = Bun.spawnSync(
      [
        process.execPath,
        "--no-env-file",
        "run",
        "media-api:generate",
        "--list-contract",
        "contract.json",
      ],
      { cwd: directory, stdout: "pipe", stderr: "pipe" },
    );
    expect(generated.exitCode, generated.stdout.toString() + generated.stderr.toString()).toBe(0);
    await Bun.write(
      `${directory}/tsconfig.json`,
      JSON.stringify({
        compilerOptions: {
          strict: true,
          noEmit: true,
          target: "ESNext",
          module: "Preserve",
          moduleResolution: "Bundler",
          types: ["bun"],
          typeRoots: ["./packages/tooling/node_modules/@types"],
          skipLibCheck: true,
        },
        include: ["packages/tooling/src/consumer.ts"],
      }),
    );
    const accepted = `import {createFetch, createSchema} from "@better-fetch/fetch";
import {getResponse, http, HttpResponse} from "msw";
import {listAddItems} from "../../../apps/tv/src/modules/media-api/generated/list-add-items.registration.generated";
const captured:Request[]=[];
const client=createFetch({schema:createSchema(listAddItems,{strict:true}),baseURL:"https://example.invalid",throw:true,retry:0,headers:{authorization:"Bearer synthetic-central"},customFetchImpl:async(url,init)=>{const request=new Request(url,init);captured.push(request);const response=await getResponse([http.post("https://example.invalid/4/list/7/items",()=>HttpResponse.json({note:"accepted"}))],request);if(!response)throw new Error("unmatched");return response;}});
const route="@post/4/list/:list_id/items";
const omitted=await client(route,{params:{list_id:7},headers:{"x-trace":"first"}});
const sent=await client(route,{params:{list_id:7},headers:{"x-trace":"second"},body:{note:"hello"}});
const note:string=sent.note;
if(omitted.note!=="accepted"||note!=="accepted")throw new Error("output");
if(captured[0]?.headers.get("x-trace")!=="first"||captured[1]?.headers.get("x-trace")!=="second")throw new Error("header");
for(const request of captured)if(request.headers.get("authorization")!=="Bearer synthetic-central")throw new Error("authorization stripped");
if(await captured[0]!.text()!=="")throw new Error("optional body");
if(await captured[1]!.text()!==JSON.stringify({note:"hello"}))throw new Error("body");
console.log("generated list locations accepted");`;
    await Bun.write(`${directory}/packages/tooling/src/consumer.ts`, accepted);
    function compile() {
      return Bun.spawnSync(
        [
          process.execPath,
          "--no-env-file",
          Bun.fileURLToPath(new URL("./bin/tsc", import.meta.resolve("typescript/package.json"))),
          "-p",
          "tsconfig.json",
        ],
        { cwd: directory, stdout: "pipe", stderr: "pipe" },
      );
    }
    const valid = compile();
    expect(valid.exitCode, valid.stdout.toString() + valid.stderr.toString()).toBe(0);
    const executed = Bun.spawnSync(
      [process.execPath, "--no-env-file", "packages/tooling/src/consumer.ts"],
      {
        cwd: directory,
        stdout: "pipe",
        stderr: "pipe",
      },
    );
    expect(executed.exitCode, executed.stdout.toString() + executed.stderr.toString()).toBe(0);
    expect(executed.stdout.toString()).toContain("generated list locations accepted");
    await Bun.write(
      `${directory}/packages/tooling/src/consumer.ts`,
      `${accepted}\nawait client(route,{params:{list_id:7},headers:{"x-trace":"third"},body:{note:42}});\nawait client(route,{params:{list_id:"7"},headers:{"x-trace":"third"}});\nawait client(route,{params:{list_id:7},headers:{"x-trace":42}});\nawait client(route,{params:{list_id:7},headers:{}});`,
    );
    const invalid = compile();
    expect(invalid.exitCode).not.toBe(0);
    expect(invalid.stdout.toString()).toContain("consumer.ts(16,74): error TS2322");
    expect(invalid.stdout.toString()).toContain("consumer.ts(17,29): error TS2322");
    expect(invalid.stdout.toString()).toContain("consumer.ts(18,");
    expect(invalid.stdout.toString()).toContain("consumer.ts(19,");
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
}, 20000);

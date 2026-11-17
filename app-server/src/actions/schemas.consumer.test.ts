import { expect, test } from "bun:test";
// Bun has no temporary-directory, canonical-path, symlink or recursive-removal API.
import { mkdtemp, realpath, rm, symlink } from "node:fs/promises";

test("strict pure action consumers compile and execute while route, parameter and output assumptions fail", async () => {
  const directory = await mkdtemp("/tmp/opencode/action-consumer-");
  try {
    for (const name of ["src", "app-server", "companion", "node_modules"])
      await symlink(await realpath(name), `${directory}/${name}`, "dir");
    for (const file of [
      "package.json",
      "tools/typecheck.ts",
      ...Array.from(new Bun.Glob("tsconfig*.json").scanSync()),
    ])
      await Bun.write(`${directory}/${file}`, Bun.file(file));
    const source = `import {createFetch,createSchema} from "@better-fetch/fetch";
import {actionRoutes,pressRoutes} from "../app-server/src/actions/schemas";
let calls=0; let invalid=false; let upstreamCalls=0;
const server=Bun.serve({hostname:"127.0.0.1",port:0,fetch(request){calls++;if(request.method!=="POST"||new URL(request.url).pathname!=="/actions/synthetic-press"||request.headers.get("content-length")!=="0")throw new Error("wire");return Response.json(invalid?{outcome:"physical_success"}:{outcome:"accepted"});}});
const client=createFetch({baseURL:server.url.origin,schema:createSchema(actionRoutes,{strict:true}),throw:true,retry:0,customFetchImpl:(input,init)=>{const request=input instanceof Request?new Request(input,init):new Request(String(input),init);if(new URL(request.url).origin!==server.url.origin)throw new Error("external destination");return fetch(request,{proxy:false,redirect:"error"});}});
const upstream=createFetch({baseURL:server.url.origin,schema:createSchema(pressRoutes,{strict:true}),throw:true,retry:0,customFetchImpl:()=>{upstreamCalls++;throw new Error("invalid upstream input reached transport");}});
try {
const result=await client("@post/actions/synthetic-press",{query:{}});
const outcome:"accepted"|"unknown"|"not_submitted"=result.outcome;
if(outcome!=="accepted")throw new Error("output");
// @ts-expect-error Deliberate invalid body tests runtime rejection before HTTP.
await client("@post/actions/synthetic-press",{query:{},body:{entity:"forbidden"}}).then(()=>{throw new Error("accepted body");},()=>{});
// @ts-expect-error Deliberate invalid query tests runtime rejection before HTTP.
await client("@post/actions/synthetic-press",{query:{service:"forbidden"}}).then(()=>{throw new Error("accepted query");},()=>{});
if(calls!==1)throw new Error("ingress validation");
await upstream("@post/api/services/input_button/press",{body:{entity_id:"input_button.synthetic_primary",parameters:{}}}).then(()=>{throw new Error("accepted parameters");},()=>{});
if(upstreamCalls!==0)throw new Error("upstream validation");
invalid=true;
await client("@post/actions/synthetic-press",{query:{}}).then(()=>{throw new Error("accepted output");},()=>{});
console.log("pure action consumer executed");
} finally {await server.stop(true);}
`;
    const compile = () =>
      Bun.spawnSync([process.execPath, "--no-env-file", "run", "typecheck"], {
        cwd: directory,
        stdout: "pipe",
        stderr: "pipe",
        timeout: 15000,
      });
    await Bun.write(`${directory}/tools/consumer.ts`, source);
    const valid = compile();
    expect(valid.exitCode, valid.stdout.toString() + valid.stderr.toString()).toBe(0);
    const executed = Bun.spawnSync([process.execPath, "--no-env-file", "tools/consumer.ts"], {
      cwd: directory,
      stdout: "pipe",
      stderr: "pipe",
      timeout: 5000,
    });
    expect(executed.exitCode, executed.stdout.toString() + executed.stderr.toString()).toBe(0);
    expect(executed.stdout.toString()).toContain("pure action consumer executed");
    const rejected = [
      'client("@get/actions/synthetic-press",{query:{}});',
      'client("@post/actions/unknown",{query:{}});',
      'client("@post/actions/synthetic-press",{query:{entity:"other"}});',
      'client("@post/actions/synthetic-press",{body:{service:"other"},query:{}});',
      'upstream("@post/api/services/input_button/press",{body:{entity_id:"input_button.other"}});',
      'const result2=await client("@post/actions/synthetic-press",{query:{}}); result2.state;',
    ];
    await Bun.write(`${directory}/tools/consumer.ts`, source + "\n" + rejected.join("\n"));
    const invalid = compile();
    const output = invalid.stdout.toString() + invalid.stderr.toString();
    expect(invalid.exitCode, output).toBe(1);
    const first = source.split("\n").length + 1;
    for (const index of rejected.keys())
      expect(output).toContain(`tools/consumer.ts(${first + index},`);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
}, 40000);

import { expect, test } from "bun:test";
// Bun has no temporary-directory, canonical-path, symlink or recursive-removal API.
import { mkdtemp, realpath, rm, symlink } from "node:fs/promises";

test("a real pure-contract Better Fetch consumer compiles and runs while invalid route/input/output assumptions fail compilation", async () => {
  const directory = await mkdtemp("/tmp/opencode/recommendation-consumer-");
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
import {recommendationRoutes} from "../app-server/src/recommendations/schemas";
let calls=0;
let invalid=false;
const upstream=Bun.serve({hostname:"127.0.0.1",port:0,fetch(request){calls++;if(new URL(request.url).pathname!=="/recommendations/movies")throw new Error("route");return Response.json(invalid?{availability:"available",data:{results:[{id:"bad"}]}}:{availability:"available",data:{results:[{id:12}]}});}});
const client=createFetch({baseURL:upstream.url.origin,schema:createSchema(recommendationRoutes,{strict:true}),throw:true,retry:0,customFetchImpl:(input,init)=>{const request=input instanceof Request?new Request(input,init):new Request(String(input),init);if(new URL(request.url).origin!==upstream.url.origin)throw new Error("external destination");return fetch(request,{proxy:false,redirect:"error"});}});
try {
const data=await client("@get/recommendations/movies",{query:{}});
if(data.availability!=="available")throw new Error("not available");
const id:number|undefined=data.data.results?.[0]?.id;
if(id!==12)throw new Error("output");
// @ts-expect-error Deliberate invalid request proves runtime validation before HTTP.
await client("@get/recommendations/movies",{query:{account:"forbidden"}}).then(()=>{throw new Error("accepted input");},()=>{});
if(calls!==1)throw new Error("request validation did not prevent HTTP");
invalid=true;
await client("@get/recommendations/movies",{query:{}}).then(()=>{throw new Error("accepted output");},()=>{});
console.log("pure recommendation consumer executed");
} finally {await upstream.stop(true);}
`;
    await Bun.write(`${directory}/tools/consumer.ts`, source);
    const compile = () =>
      Bun.spawnSync([process.execPath, "--no-env-file", "run", "typecheck"], {
        cwd: directory,
        stdout: "pipe",
        stderr: "pipe",
        timeout: 15000,
      });
    const valid = compile();
    expect(valid.exitCode, valid.stdout.toString() + valid.stderr.toString()).toBe(0);
    const executed = Bun.spawnSync([process.execPath, "--no-env-file", "tools/consumer.ts"], {
      cwd: directory,
      stdout: "pipe",
      stderr: "pipe",
      timeout: 5000,
    });
    expect(executed.exitCode, executed.stdout.toString() + executed.stderr.toString()).toBe(0);
    expect(executed.stdout.toString()).toContain("pure recommendation consumer executed");
    const rejected = [
      'client("@get/health",{query:{}});',
      'client("@get/recommendations/movies",{query:{account:"other"}});',
      'client("@get/recommendations/movies",{query:{page:2}});',
      'const data=await client("@get/recommendations/movies",{query:{}}); if(data.availability==="available"){const guaranteed:number=data.data.results[0].id;}',
      'const data2=await client("@get/recommendations/movies",{query:{}}); data2.token;',
      'recommendationRoutes["@get/recommendations/movies"].output.parse({}).missing;',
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

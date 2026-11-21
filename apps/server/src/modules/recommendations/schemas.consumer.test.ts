import { TestConsumer } from "../../testing-consumer";
import { expect, test } from "bun:test";
// Bun has no temporary-directory, canonical-path, symlink or recursive-removal API.
import { mkdtemp, rm } from "node:fs/promises";

test("a real pure-contract Better Fetch consumer compiles and runs while invalid route/input/output assumptions fail compilation", async () => {
  const directory = await mkdtemp("/tmp/opencode/recommendation-consumer-");
  try {
    await TestConsumer.prepare({ destination: directory });
    const source = `import {createFetch,createSchema} from "@better-fetch/fetch";
import {recommendationRoutes} from "./modules/recommendations/schemas";
const schema=createSchema(recommendationRoutes,{strict:true});
let calls=0;
let invalid=false;
const upstream=Bun.serve({hostname:"127.0.0.1",port:0,fetch(request){calls++;if(new URL(request.url).pathname!=="/recommendations/movies")throw new Error("route");return Response.json(invalid?{availability:"available",data:{results:[{id:"bad"}]}}:{availability:"available",data:{results:[{id:12}]}});}});
const client=createFetch({baseURL:upstream.url.origin,schema,throw:true,retry:0,customFetchImpl:(input,init)=>{const request=input instanceof Request?new Request(input,init):new Request(String(input),init);if(new URL(request.url).origin!==upstream.url.origin)throw new Error("external destination");return fetch(request,{proxy:false,redirect:"error"});}});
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
    await Bun.write(`${directory}/apps/server/src/consumer.ts`, source);
    const compile = () => TestConsumer.compile({ directory });
    const valid = compile();
    expect(valid.exitCode, valid.stdout.toString() + valid.stderr.toString()).toBe(0);
    const executed = Bun.spawnSync(
      [process.execPath, "--no-env-file", "apps/server/src/consumer.ts"],
      {
        cwd: directory,
        stdout: "pipe",
        stderr: "pipe",
        timeout: 5000,
      },
    );
    expect(executed.exitCode, executed.stdout.toString() + executed.stderr.toString()).toBe(0);
    expect(executed.stdout.toString()).toContain("pure recommendation consumer executed");
    const rejected = [
      'client("@get/status/:key",{params:{key:"primary"},query:{}});',
      'client("@get/recommendations/unknown",{query:{}});',
      'client("@get/recommendations/movies",{query:{account:"other"}});',
      'client("@get/recommendations/movies",{query:{page:2}});',
      'const data=await client("@get/recommendations/movies",{query:{}}); if(data.availability==="available"){const guaranteed:number=data.data.results[0].id;}',
      'const data2=await client("@get/recommendations/movies",{query:{}}); data2.token;',
      'recommendationRoutes["@get/recommendations/movies"].output.parse({}).missing;',
    ];
    await Bun.write(
      `${directory}/apps/server/src/consumer.ts`,
      source + "\n" + rejected.join("\n"),
    );
    const invalid = compile();
    const output = invalid.stdout.toString() + invalid.stderr.toString();
    expect(invalid.exitCode, output).toBe(1);
    const first = source.split("\n").length + 1;
    for (const index of rejected.keys())
      expect(output).toContain(`apps/server/src/consumer.ts(${first + index},`);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
}, 40000);

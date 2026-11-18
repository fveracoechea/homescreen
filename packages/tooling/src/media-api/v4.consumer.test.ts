import { WorkspaceFixture } from "../testing/workspace";
import { expect, test } from "bun:test";
// Bun has no temporary-directory, canonical-path, symlink or recursive-removal API.
import { mkdtemp, rm } from "node:fs/promises";

test("actual generated authentication/account/list consumers compile and execute without defaulting response fields or admitting delete", async () => {
  const directory = await mkdtemp("/tmp/opencode/v4-consumer-");
  try {
    await WorkspaceFixture.prepare({ root: process.cwd(), destination: directory });
    for await (const file of new Bun.Glob("apps/*/src/**/*").scan({ onlyFiles: true }))
      await Bun.write(`${directory}/${file}`, Bun.file(file));
    for (const file of [
      "package.json",
      "packages/tooling/src/typecheck.ts",
      ...Array.from(new Bun.Glob("tsconfig*.json").scanSync()),
    ])
      await Bun.write(`${directory}/${file}`, Bun.file(file));
    const source = `import {Account} from "../../../apps/tv/src/modules/account/main";
import {Lists} from "../../../apps/tv/src/modules/lists/main";
import {MediaApi} from "../../../apps/tv/src/modules/media-api/main";
import {MediaSchemas} from "../../../apps/tv/src/modules/media-api/schemas";
import {useSuspenseQuery} from "@tanstack/preact-query";
import {createFetch,createSchema} from "@better-fetch/fetch";
import {movieFetch} from "../../../apps/tv/src/development/movie-http";
import {http,HttpResponse} from "msw/http";
import {z} from "zod";
import {v4AuthCreateRequestToken,V4AuthCreateRequestTokenBody,V4AuthCreateRequestTokenResponse} from "../../../apps/tv/src/modules/media-api/generated/v4-auth-create-request-token.generated";
import {v4AuthCreateAccessToken,V4AuthCreateAccessTokenBody,V4AuthCreateAccessTokenResponse} from "../../../apps/tv/src/modules/media-api/generated/v4-auth-create-access-token.generated";
import {v4AuthLogout,V4AuthLogoutBody} from "../../../apps/tv/src/modules/media-api/generated/v4-auth-logout.generated";
import {v4ListUpdateItems,V4ListUpdateItemsBody} from "../../../apps/tv/src/modules/media-api/generated/v4-list-update-items.generated";
import {v4ListCreate} from "../../../apps/tv/src/modules/media-api/generated/v4-list-create.generated";
import {v4ListItemStatus} from "../../../apps/tv/src/modules/media-api/generated/v4-list-item-status.generated";
import {V4ListDeleteParams} from "../../../apps/tv/src/modules/media-api/generated/v4-list-delete.generated";
export function useConsumer(){const raw=useSuspenseQuery(Account.$.recommendations({})).data;const selected:string[]=useSuspenseQuery(Account.$.recommendations({select:data=>data.results?.map(row=>row.title??"")??[]})).data;const page:number|undefined=raw.page;return {selected,page};}
const fetch=movieFetch([http.put("https://api.themoviedb.org/4/list/7/items",async({request})=>{if(JSON.stringify(await request.json())!==JSON.stringify({items:[{media_type:"movie",media_id:11,comment:"Loved it"}]}))throw new Error("body mismatch");return HttpResponse.json({success:true,results:[{media_id:11,media_type:"movie",success:true}]});}),http.get("https://api.themoviedb.org/4/account/alice/movie/recommendations",()=>HttpResponse.json({results:[{title:"Personalized"}]}))]);
const update=createFetch({schema:createSchema(v4ListUpdateItems,{strict:true}),baseURL:"https://api.themoviedb.org",throw:true,retry:0,customFetchImpl:fetch});
const result=await update("@put/4/list/:list_id/items",{params:{list_id:7},body:{items:[{media_type:"movie",media_id:11,comment:"Loved it"}]}});
const success:boolean|undefined=result.success;if(success!==true)throw new Error("unconfirmed update");
const api=MediaApi.create({fetch,syntheticSession:{scope:"alice",accountObjectId:"alice",accessToken:"synthetic-alice"}});
const account=await api.accountRecommendations({scope:api.session.getSnapshot(),query:{}});
if(account.results?.[0]?.title!=="Personalized")throw new Error("account output");
export const authBody:z.input<typeof V4AuthCreateRequestTokenBody>={redirect_to:"https://example.invalid"};
export const accessBody:z.input<typeof V4AuthCreateAccessTokenBody>={request_token:"synthetic-request"};
export const logoutBody:z.input<typeof V4AuthLogoutBody>={access_token:"synthetic-access"};
export const updateBody:z.input<typeof V4ListUpdateItemsBody>={};
const authOutput:z.output<typeof V4AuthCreateRequestTokenResponse>={};
const token:string|undefined=authOutput.request_token;
if(JSON.stringify(V4AuthCreateAccessTokenResponse.parse({}))!=="{}")throw new Error("response defaults");
export const contractOnly=[v4AuthCreateAccessToken,v4AuthCreateRequestToken,v4AuthLogout,v4ListCreate,v4ListItemStatus,V4ListDeleteParams,token];
export const optional:Parameters<typeof api.updateListItems>[0]={id:7,scope:api.session.getSnapshot(),body:undefined};
console.log("generated v4 consumers executed");`;
    await Bun.write(`${directory}/packages/tooling/src/v4-consumer.ts`, source);
    function compile() {
      return Bun.spawnSync([process.execPath, "--no-env-file", "run", "typecheck"], {
        cwd: directory,
        stdout: "pipe",
        stderr: "pipe",
        timeout: 15000,
      });
    }
    const valid = compile();
    expect(valid.exitCode, valid.stdout.toString() + valid.stderr.toString()).toBe(0);
    const executed = Bun.spawnSync(
      [process.execPath, "--no-env-file", "packages/tooling/src/v4-consumer.ts"],
      {
        cwd: directory,
        stdout: "pipe",
        stderr: "pipe",
      },
    );
    expect(executed.exitCode, executed.stdout.toString() + executed.stderr.toString()).toBe(0);
    expect(executed.stdout.toString()).toContain("generated v4 consumers executed");
    const rejected = [
      "Account.$.recommendations();",
      'Account.$.recommendations({page:"2"});',
      'Account.$.recommendations({accountObjectId:"other"});',
      "Account.$.recommendations({select:(data:string)=>data});",
      "const tokenRequired:string=authOutput.request_token;",
      "const accessBad:z.input<typeof V4AuthCreateAccessTokenBody>={request_token:1};",
      'const authBad:z.input<typeof V4AuthCreateRequestTokenBody>={RAW_BODY:"{}"};',
      "const logoutBad:z.input<typeof V4AuthLogoutBody>={access_token:1};",
      "const updateBad:z.input<typeof V4ListUpdateItemsBody>={items:[{comment:1}]};",
      'update("@put/4/list/:list_id/items",{body:{}});',
      'update("@put/4/list/:list_id/items",{params:{list_id:"7"},body:{}});',
      'const queryBad:Parameters<typeof api.accountRecommendations>[0]={scope:"alice",query:{page:"2"}};',
      'api.accountRecommendations({scope:"alice",query:{},headers:{authorization:"other"}});',
      'api.clearList({id:7,scope:"alice",retry:5});',
      "MediaSchemas.listDelete;",
      "api.deleteList({id:7});",
      "Lists.$.clear({id:7});",
      "Lists.$.updateItems({id:7});",
      "function requiredTitle(data:Awaited<ReturnType<typeof api.accountRecommendations>>){const title:string=data.results?.[0]?.title;return title;}",
      'const nullableTitle:z.output<typeof MediaSchemas.accountRecommendations["@get/4/account/:account_object_id/movie/recommendations"]["output"]>={results:[{title:null}]};',
    ];
    await Bun.write(
      `${directory}/packages/tooling/src/v4-consumer.ts`,
      source + "\n" + rejected.join("\n"),
    );
    const invalid = compile();
    const output = invalid.stdout.toString() + invalid.stderr.toString();
    expect(invalid.exitCode, output).toBe(1);
    const first = source.split("\n").length + 1;
    for (let line = first; line < first + rejected.length; line++)
      expect(output).toContain(`v4-consumer.ts(${line},`);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
}, 40000);

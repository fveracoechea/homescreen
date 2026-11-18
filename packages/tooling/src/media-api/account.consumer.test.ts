import { WorkspaceFixture } from "../testing/workspace";
import { expect, test } from "bun:test";
// Bun has no temporary-directory, canonical-path, symlink or recursive-removal API.
import { mkdtemp, rm } from "node:fs/promises";

test("compiled public account consumers preserve selectors, identity separation and generated optional locations", async () => {
  const directory = await mkdtemp("/tmp/opencode/account-consumer-");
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
import {MediaApi,type AccountDetails,type SyntheticSession} from "../../../apps/tv/src/modules/media-api/main";
import {MediaSchemas} from "../../../apps/tv/src/modules/media-api/schemas";
import {useSuspenseQuery} from "@tanstack/preact-query";
import {createFetch,createSchema} from "@better-fetch/fetch";
import {movieFetch} from "../../../apps/tv/src/development/movie-http";
import {http,HttpResponse} from "msw/http";
import type {V3AuthenticationCreateSessionBody} from "../../../apps/tv/src/modules/media-api/generated/v3-authentication-create-session.generated";
import type {z} from "zod";
export const futureAuth:z.input<typeof V3AuthenticationCreateSessionBody>={request_token:"synthetic-request"};
export function useConsumer(){const selected:string=useSuspenseQuery(Account.$.details({select:Account.selectors.username})).data;const raw:AccountDetails=useSuspenseQuery(Account.$.details({})).data;return {selected,raw};}
export const v4Only:SyntheticSession={scope:"alice",accountObjectId:"548",accessToken:"synthetic-alice"};
const api=MediaApi.create({syntheticSession:{...v4Only,accountId:548},fetch:movieFetch([
http.get("https://api.themoviedb.org/3/account/548",()=>HttpResponse.json({id:548,username:"Alice"})),
http.post("https://api.themoviedb.org/3/account/548/favorite",()=>HttpResponse.json({status_code:1})),
http.get("https://api.themoviedb.org/3/configuration/languages",()=>HttpResponse.json([{iso_639_1:"en",name:"English"}])),
http.get("https://api.themoviedb.org/3/keyword/1701",()=>HttpResponse.json({name:"hero"}))])});
const data=await api.accountDetails({scope:api.session.getSnapshot()});const name:string|undefined=data.username;
if(name!=="Alice")throw new Error("account output");
if((await api.addAccountFavorite({scope:api.session.getSnapshot(),body:{media_id:11,media_type:"movie",favorite:true}})).status_code!==1)throw new Error("write output");
if((await api.configurationLanguages({}))[0]?.name!=="English")throw new Error("metadata output");
if((await api.keywordDetails({params:{keyword_id:1701}})).name!=="hero")throw new Error("required path output");
const generated=createFetch({baseURL:"https://api.themoviedb.org",schema:createSchema(MediaSchemas.accountAddFavorite,{strict:true}),throw:true,retry:0,customFetchImpl:movieFetch([http.post("https://api.themoviedb.org/3/account/548/favorite",({request})=>{if(new URL(request.url).search!=="")throw new Error("optional query");return HttpResponse.json({status_code:1});})])});
await generated("@post/3/account/:account_id/favorite",{params:{account_id:548}});
await generated("@post/3/account/:account_id/favorite",{params:{account_id:548},query:{},body:{media_id:11,favorite:true}});
export const mutation=Account.addFavorite({media_id:11,media_type:"movie"});
console.log("generated account consumer executed");`;
    await Bun.write(`${directory}/packages/tooling/src/consumer.ts`, source);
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
      [process.execPath, "--no-env-file", "packages/tooling/src/consumer.ts"],
      {
        cwd: directory,
        stdout: "pipe",
        stderr: "pipe",
        timeout: 10000,
      },
    );
    expect(executed.exitCode, executed.stdout.toString() + executed.stderr.toString()).toBe(0);
    expect(executed.stdout.toString()).toContain("generated account consumer executed");
    const rejected = [
      "Account.$.details();",
      "Account.$.details({accountId:548});",
      'Account.$.details({accessToken:"synthetic-secret"});',
      "Account.$.details({select:(value:string)=>value});",
      "Account.$.addFavorite({media_id:11});",
      'const wrongV3:SyntheticSession={...v4Only,accountId:"548"};',
      "const wrongV4:SyntheticSession={...v4Only,accountObjectId:548};",
      'api.addAccountFavorite({scope:"scope",body:{RAW_BODY:"{}"}});',
      'api.addAccountFavorite({scope:"scope",body:{favorite:"true"}});',
      'api.accountDetails({scope:"scope",accountId:548});',
      'api.accountDetails({scope:"scope",headers:{authorization:"other"}});',
      "api.configurationLanguages({disableValidation:true});",
      "api.keywordDetails({params:{}});",
      'generated("@post/3/account/:account_id/favorite",{params:{account_id:"548"}});',
      "MediaSchemas.authenticationCreateRequestToken;",
      "api.authenticationCreateRequestToken({});",
      'const unsafeFutureAuth:z.input<typeof V3AuthenticationCreateSessionBody>={RAW_BODY:"{}"};',
    ];
    await Bun.write(
      `${directory}/packages/tooling/src/consumer.ts`,
      source + "\n" + rejected.join("\n"),
    );
    const invalid = compile();
    const output = invalid.stdout.toString() + invalid.stderr.toString();
    expect(invalid.exitCode, output).toBe(1);
    const first = source.split("\n").length + 1;
    for (let line = first; line < first + rejected.length; line++)
      expect(output).toContain(`consumer.ts(${line},`);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
}, 40000);

import { WorkspaceFixture } from "../testing/workspace";
import { expect, test } from "bun:test";
// Bun has no temporary-directory, canonical-path, symlink or recursive-removal API.
import { mkdtemp, rm } from "node:fs/promises";

test("the configured compiler accepts inferred list readers and writes and rejects unsafe callers", async () => {
  const directory = await mkdtemp("/tmp/opencode/lists-consumer-");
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
    const accepted = `import {Lists} from "../../../apps/tv/src/modules/lists/main";
import {useSuspenseQuery,useMutation} from "@tanstack/preact-query";
import type {ListDetails,AddedListItems} from "../../../apps/tv/src/modules/media-api/main";
export function useConsumer(){
 const raw:ListDetails=useSuspenseQuery(Lists.$.details({id:7})).data;
 const selected:string[]=useSuspenseQuery(Lists.$.details({id:7,select:Lists.selectors.titles})).data;
 const write=useMutation(Lists.addItems({id:7}));
 const result:AddedListItems|undefined=write.data;
 write.mutate({items:[{media_type:"movie",media_id:11}]});
 return {raw,selected,result};
}`;
    await Bun.write(`${directory}/packages/tooling/src/consumer.ts`, accepted);
    function check() {
      return Bun.spawnSync([process.execPath, "--no-env-file", "run", "typecheck"], {
        cwd: directory,
        stdout: "pipe",
        stderr: "pipe",
        timeout: 15000,
      });
    }
    const valid = check();
    expect(valid.exitCode, valid.stdout.toString() + valid.stderr.toString()).toBe(0);
    await Bun.write(
      `${directory}/packages/tooling/src/consumer.ts`,
      `${accepted}
Lists.$.details();
Lists.$.details({id:"7"});
Lists.$.details({id:7,page:"2"});
Lists.$.details({id:7,accessToken:"synthetic-alice"});
Lists.$.details({id:7,select:(data:string)=>data});
Lists.$.addItems({id:7});
useMutation(Lists.addItems({id:7})).mutate({items:[{media_id:"11"}]});
useMutation(Lists.addItems({id:7})).mutate({RAW_BODY:"{}"});`,
    );
    const invalid = check();
    expect(invalid.exitCode).toBe(1);
    const output = invalid.stdout.toString() + invalid.stderr.toString();
    for (const line of [12, 13, 14, 15, 16, 17, 18, 19])
      expect(output).toContain(`consumer.ts(${line},`);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
}, 40000);

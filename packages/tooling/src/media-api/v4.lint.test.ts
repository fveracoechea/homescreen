import { WorkspaceFixture } from "../testing/workspace";
import { expect, test } from "bun:test";
// Bun has no temporary-directory, canonical-path, symlink or recursive-removal API.
import { mkdtemp, rm } from "node:fs/promises";

test("configured lint accepts v4 public consumers and rejects optional read inputs, private imports and unauthorized transport", async () => {
  const directory = await mkdtemp("/tmp/opencode/v4-lint-");
  try {
    await WorkspaceFixture.prepare({ root: process.cwd(), destination: directory });
    for (const path of [
      "package.json",
      ".oxlintrc.json",
      ...Array.from(new Bun.Glob("tsconfig*.json").scanSync()),
      ...Array.from(new Bun.Glob("packages/tooling/src/lint/*.ts").scanSync()).filter(
        (file) => !file.endsWith(".test.ts"),
      ),
    ])
      await Bun.write(`${directory}/${path}`, Bun.file(path));
    const entry = "apps/tv/src/modules/account/query-options/main.ts";
    const ui = "apps/tv/src/modules/account/ui/probe.ts";
    const valid = new Map([
      [
        entry,
        "interface Input<T>{select?:(data:string)=>T} export function recommendations<T=string>(input:Input<T>){const {select}=input;return {select};}",
      ],
      [
        "apps/tv/src/modules/account/main.ts",
        'import {recommendations} from "./query-options/main";export const Account={$:{recommendations}};',
      ],
      [
        ui,
        'import {Account} from "../main";export const options=Account.$.recommendations({select:data=>data.length});',
      ],
      ["apps/tv/src/modules/lists/query-options/actions.ts", "export const privateAction=1;"],
    ]);
    async function lint(files: ReadonlyMap<string, string>, diagnostic?: string) {
      await rm(`${directory}/src`, { recursive: true, force: true });
      for (const [path, text] of files) await Bun.write(`${directory}/${path}`, text);
      const result = Bun.spawnSync([process.execPath, "--no-env-file", "run", "lint"], {
        cwd: directory,
        stdout: "pipe",
        stderr: "pipe",
        timeout: 15000,
      });
      const output = result.stdout.toString() + result.stderr.toString();
      expect(result.exitCode, output).toBe(diagnostic ? 1 : 0);
      if (diagnostic) expect(output).toContain(diagnostic);
    }
    await lint(valid);
    await lint(
      new Map([
        ...valid,
        [entry, "export function recommendations(input?:{page?:number}){return input;}"],
      ]),
      "query-input-object",
    );
    await lint(
      new Map([
        ...valid,
        [
          ui,
          'import {privateAction} from "../../lists/query-options/actions";export const bad=privateAction;',
        ],
      ]),
      "private module",
    );
    await lint(
      new Map([
        ...valid,
        [ui, 'import {createFetch} from "@better-fetch/fetch";export const bad=createFetch();'],
      ]),
      "restricted media transport",
    );
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
}, 60000);

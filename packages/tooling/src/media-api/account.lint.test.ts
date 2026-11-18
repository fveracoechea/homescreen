import { WorkspaceFixture } from "../testing/workspace";
import { expect, test } from "bun:test";
// Bun has no temporary-directory, canonical-path, symlink or recursive-removal API.
import { mkdtemp, rm } from "node:fs/promises";

test("configured lint keeps Account reads object-shaped, query policy private and transport restricted", async () => {
  const directory = await mkdtemp("/tmp/opencode/account-lint-");
  try {
    await WorkspaceFixture.prepare({ root: process.cwd(), destination: directory });
    for (const file of [
      "package.json",
      ".oxlintrc.json",
      ...Array.from(new Bun.Glob("tsconfig*.json").scanSync()),
      ...Array.from(new Bun.Glob("packages/tooling/src/lint/*.ts").scanSync()).filter(
        (file) => !file.endsWith(".test.ts"),
      ),
    ])
      await Bun.write(`${directory}/${file}`, Bun.file(file));
    const entry = "apps/tv/src/modules/account/query-options/main.ts";
    const privateFile = "apps/tv/src/modules/account/query-options/private.ts";
    const ui = "apps/tv/src/modules/account/ui/probe.ts";
    const valid = new Map([
      [
        entry,
        "interface Input<T>{select?:(data:string)=>T} export function details<T=string>(input:Input<T>){const {select}=input;return {select};}",
      ],
      [privateFile, "export const privateValue=1;"],
      [
        "apps/tv/src/modules/account/main.ts",
        'import {details} from "./query-options/main";export const Account={$:{details}};',
      ],
      [
        ui,
        'import {Account} from "../main";export const options=Account.$.details({select:data=>data.length});',
      ],
    ]);
    async function lint(files: ReadonlyMap<string, string>, diagnostic?: string) {
      await rm(`${directory}/src`, { recursive: true, force: true });
      for (const [file, text] of files) await Bun.write(`${directory}/${file}`, text);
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
        [entry, "export function details(input?:{select?:string}){return input;}"],
      ]),
      "query-input-object",
    );
    await lint(
      new Map([
        ...valid,
        [
          ui,
          'import {privateValue} from "../query-options/private";export const bad=privateValue;',
        ],
      ]),
      "private sub-module",
    );
    await lint(
      new Map([
        ...valid,
        [
          "apps/tv/src/modules/movie/probe.ts",
          'import {privateValue} from "../account/query-options/private";export const bad=privateValue;',
        ],
      ]),
      "private module",
    );
    await lint(
      new Map([
        ...valid,
        [ui, 'import {createFetch} from "@better-fetch/fetch";export const client=createFetch();'],
      ]),
      "restricted media transport",
    );
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
}, 60000);

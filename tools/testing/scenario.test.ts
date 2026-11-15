import { expect, test } from "bun:test";
// Bun has no directory lifecycle or symlink creation API.
import { mkdir, mkdtemp, rm, symlink } from "node:fs/promises";
import { loadScenarios, validateFixturePath } from "./scenario";

await mkdir("/tmp/opencode", { recursive: true });

async function rejects(operation: Promise<unknown>, message = "") {
  let failure: unknown;
  try {
    await operation;
  } catch (error) {
    failure = error;
  }
  expect(failure).toBeInstanceOf(Error);
  if (message) expect(String(failure)).toContain(message);
}

test("scenario discovery validates declarations and refuses missing, empty or escaped fixtures", async () => {
  const directory = await mkdtemp("/tmp/opencode/scenario-unit-");
  const previous = process.cwd();
  try {
    process.chdir(directory);
    await mkdir("src", { recursive: true });
    await mkdir("tools/testing/fixtures", { recursive: true });
    await Bun.write("src/valid.browser.tsx", "export {};");
    await Bun.write(
      "tools/testing/fixtures/valid.ts",
      "export const scenarios=[{name:'valid',source:'src/valid.browser.tsx',async setup(){return {url:'about:blank',async run(){},stop(){}}}}];",
    );
    const scenarios = await loadScenarios(["tools/testing/fixtures/valid.ts"]);
    expect(
      scenarios.map(({ module, scenario }) => [module, scenario.name, scenario.source]),
    ).toEqual([["tools/testing/fixtures/valid.ts", "valid", "src/valid.browser.tsx"]]);
    await rejects(loadScenarios(["tools/testing/fixtures/missing.ts"]));
    await rejects(
      loadScenarios(["tools/testing/fixtures/valid.ts", "tools/testing/fixtures/valid.ts"]),
      "Duplicate",
    );
    await Bun.write("tools/testing/fixtures/empty.ts", "export const scenarios=[];");
    await rejects(loadScenarios(["tools/testing/fixtures/empty.ts"]));
    await Bun.write(
      "tools/testing/fixtures/invalid.ts",
      "export const scenarios=[{name:'bad',source:'../escape',setup:1}];",
    );
    await rejects(loadScenarios(["tools/testing/fixtures/invalid.ts"]));
    for (const path of [
      "src/../src/valid.browser.tsx",
      "/src/valid.browser.tsx",
      "companion/valid.browser.tsx",
    ])
      await rejects(validateFixturePath(path, "browser"));
    for (const path of [
      "tools/testing/fixtures/valid.test.ts",
      "tools/testing/fixtures/../valid.ts",
    ])
      await rejects(validateFixturePath(path, "host"));
    await symlink(`${directory}/src/valid.browser.tsx`, "src/link.browser.tsx");
    await rejects(validateFixturePath("src/link.browser.tsx", "browser"), "regular");
  } finally {
    process.chdir(previous);
    await rm(directory, { recursive: true, force: true });
  }
});

import { expect, test } from "bun:test";
// Bun has no directory lifecycle or symlink creation API.
import { mkdir, mkdtemp, rm, symlink } from "node:fs/promises";
import { loadScenarios, validateFixturePath } from "./scenario";

await mkdir("/tmp/opencode", { recursive: true });

test("scenario discovery bounds host modules and total registered cases", async () => {
  const directory = await mkdtemp("/tmp/opencode/scenario-limits-");
  const previous = process.cwd();
  try {
    process.chdir(directory);
    await Bun.write("src/limit.browser.tsx", "export {};");
    const setup = "async setup(){return {url:'about:blank',async run(){},stop(){}}}";
    const declarations = Array.from(
      { length: 128 },
      (_, index) => `{name:'limit-${index}',source:'src/limit.browser.tsx',${setup}}`,
    );
    await Bun.write(
      "tools/testing/fixtures/at-limit.ts",
      `export const scenarios=[${declarations.join(",")}];`,
    );
    const accepted = await succeeds(loadScenarios(["tools/testing/fixtures/at-limit.ts"]));
    expect(accepted?.length).toBe(128);
    await Bun.write(
      "tools/testing/fixtures/above-limit.ts",
      `export const scenarios=[${declarations.join(",")},{name:'overflow',source:'src/limit.browser.tsx',${setup}}];`,
    );
    await rejects(loadScenarios(["tools/testing/fixtures/above-limit.ts"]), "Too big");
    await Bun.write(
      "tools/testing/fixtures/tail.ts",
      `export const scenarios=[{name:'tail',source:'src/limit.browser.tsx',${setup}}];`,
    );
    await rejects(
      loadScenarios(["tools/testing/fixtures/at-limit.ts", "tools/testing/fixtures/tail.ts"]),
      "Browser scenario limit exceeded",
    );
    await rejects(
      loadScenarios(Array.from({ length: 65 }, () => "tools/testing/fixtures/tail.ts")),
      "Too big",
    );
  } finally {
    process.chdir(previous);
    await rm(directory, { recursive: true, force: true });
  }
});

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

async function succeeds<T>(operation: Promise<T>) {
  const result = await operation.then(
    (value) => ({ value, error: undefined }),
    (error: unknown) => ({ value: undefined, error }),
  );
  expect(result.error === undefined).toBe(true);
  return result.value;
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
    const scenarios = await succeeds(loadScenarios(["tools/testing/fixtures/valid.ts"]));
    expect(
      scenarios?.map((entry) => [entry?.module, entry?.scenario?.name, entry?.scenario?.source]),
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
    await mkdir("src/alias-target");
    await Bun.write("src/alias-target/valid.browser.tsx", "export {};");
    await symlink(`${directory}/src/alias-target`, "src/alias", "dir");
    await rejects(validateFixturePath("src/alias/valid.browser.tsx", "browser"), "regular");
    await mkdir("src/directory.browser.tsx");
    await rejects(validateFixturePath("src/directory.browser.tsx", "browser"), "regular");

    for (const path of ["src/modules/Launcher_2/nested-view.browser.tsx", "src/a.browser.tsx"]) {
      await Bun.write(path, "export {};");
      await succeeds(validateFixturePath(path, "browser"));
    }
    await Bun.write("tools/testing/fixtures/multi-word-fixture.ts", "export {};");
    await succeeds(validateFixturePath("tools/testing/fixtures/multi-word-fixture.ts", "host"));

    for (const path of [
      "prefix/src/valid.browser.tsx",
      "src/valid.browser.tsx.extra",
      "src/space dir/valid.browser.tsx",
      "src/invalid!.browser.tsx",
    ]) {
      await Bun.write(path, "export {};");
      await rejects(validateFixturePath(path, "browser"));
    }
    for (const path of [
      "prefix/tools/testing/fixtures/valid.ts",
      "tools/testing/fixtures/valid.ts.extra",
      "tools/testing/fixtures/valid-1.ts",
      "tools/testing/fixtures/INVALID.ts",
    ]) {
      await Bun.write(path, "export {};");
      await rejects(validateFixturePath(path, "host"));
    }

    const setup = "async setup(){return {url:'about:blank',async run(){},stop(){}}}";
    const writeScenario = async (file: string, declaration: string) => {
      const path = `tools/testing/fixtures/${file}.ts`;
      await Bun.write(path, `export const scenarios=[${declaration}];`);
      return path;
    };
    const multiple = await writeScenario(
      "multiple",
      `{name:'multi-part-42',source:'src/modules/Launcher_2/nested-view.browser.tsx',${setup}},` +
        `{name:'${"a".repeat(80)}',source:'src/a.browser.tsx',${setup}}`,
    );
    const registered = await succeeds(loadScenarios([multiple]));
    expect(
      registered?.map(({ module, scenario }) => ({
        module,
        name: scenario.name,
        source: scenario.source,
        setup: typeof scenario.setup,
      })),
    ).toEqual([
      {
        module: multiple,
        name: "multi-part-42",
        source: "src/modules/Launcher_2/nested-view.browser.tsx",
        setup: "function",
      },
      {
        module: multiple,
        name: "a".repeat(80),
        source: "src/a.browser.tsx",
        setup: "function",
      },
    ]);
    expect(await succeeds(loadScenarios([]))).toEqual([]);

    let suffix = "";
    for (const name of ["!valid", "valid!", "a".repeat(81), "", "two--words"]) {
      suffix += "x";
      const path = await writeScenario(
        `invalid-name-${suffix}`,
        `{name:${JSON.stringify(name)},source:'src/valid.browser.tsx',${setup}}`,
      );
      await rejects(loadScenarios([path]));
    }
    const invalidSetup = await writeScenario(
      "invalid-setup",
      "{name:'invalid-setup',source:'src/valid.browser.tsx',setup:1}",
    );
    await rejects(loadScenarios([invalidSetup]));
    for (const source of [
      "src/missing.browser.tsx",
      "src/link.browser.tsx",
      "src/directory.browser.tsx",
    ]) {
      suffix += "x";
      const path = await writeScenario(
        `invalid-source-${suffix}`,
        `{name:'invalid-source',source:${JSON.stringify(source)},${setup}}`,
      );
      await rejects(loadScenarios([path]));
    }

    for (const name of [
      "product",
      "overview",
      "settings",
      "unknown",
      "button",
      "compatibility",
      "storage-write",
      "storage-read",
      "untrusted",
      "failure",
      "timeout",
      "tls",
    ]) {
      const path = await writeScenario(
        `reserved-${name}`,
        `{name:'${name}',source:'src/valid.browser.tsx',${setup}}`,
      );
      await rejects(loadScenarios([path]), `Duplicate browser scenario: ${name}`);
    }
    const duplicate = await writeScenario(
      "duplicate",
      `{name:'valid',source:'src/valid.browser.tsx',${setup}}`,
    );
    await rejects(loadScenarios(["tools/testing/fixtures/valid.ts", duplicate]), "Duplicate");
  } finally {
    process.chdir(previous);
    await rm(directory, { recursive: true, force: true });
  }
});

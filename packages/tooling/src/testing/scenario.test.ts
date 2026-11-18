import { expect, test } from "bun:test";
// Bun has no directory lifecycle or symlink creation API.
import { mkdir, mkdtemp, rm, symlink } from "node:fs/promises";
import { loadScenarios, validateFixturePath } from "./scenario";
import { z } from "zod";

await mkdir("/tmp/opencode", { recursive: true });

async function loadAcceptedScenarios(paths: readonly string[]) {
  let scenarios: Awaited<ReturnType<typeof loadScenarios>> | undefined;
  let rejection: z.ZodError["issues"] | string | undefined;
  try {
    scenarios = await loadScenarios(paths);
  } catch (error) {
    if (error instanceof z.ZodError) rejection = error.issues;
    else if (
      error instanceof Error &&
      error.name === "Error" &&
      (error.message === "Browser scenario limit exceeded" ||
        error.message.startsWith("Duplicate browser scenario: ") ||
        error.message.startsWith("Fixture must be a regular in-repository file: "))
    )
      rejection = error.message;
    else throw error;
  }
  expect(rejection).toBeUndefined();
  return scenarios;
}

test("scenario discovery bounds host modules and total registered cases", async () => {
  const directory = await mkdtemp("/tmp/opencode/scenario-limits-");
  const previous = process.cwd();
  try {
    process.chdir(directory);
    await Bun.write("apps/tv/src/limit.browser.tsx", "export {};");
    const setup = "async setup(){return {url:'about:blank',async run(){},stop(){}}}";
    const declarations = Array.from(
      { length: 128 },
      (_, index) => `{name:'limit-${index}',source:'apps/tv/src/limit.browser.tsx',${setup}}`,
    );
    await Bun.write(
      "packages/tooling/src/testing/fixtures/at-limit.ts",
      `export const scenarios=[${declarations.join(",")}];`,
    );
    const accepted = await loadAcceptedScenarios([
      "packages/tooling/src/testing/fixtures/at-limit.ts",
    ]);
    expect(accepted?.length).toBe(128);
    await Bun.write(
      "packages/tooling/src/testing/fixtures/above-limit.ts",
      `export const scenarios=[${declarations.join(",")},{name:'overflow',source:'apps/tv/src/limit.browser.tsx',${setup}}];`,
    );
    await rejects(
      loadScenarios(["packages/tooling/src/testing/fixtures/above-limit.ts"]),
      "Too big",
    );
    await Bun.write(
      "packages/tooling/src/testing/fixtures/tail.ts",
      `export const scenarios=[{name:'tail',source:'apps/tv/src/limit.browser.tsx',${setup}}];`,
    );
    await rejects(
      loadScenarios([
        "packages/tooling/src/testing/fixtures/at-limit.ts",
        "packages/tooling/src/testing/fixtures/tail.ts",
      ]),
      "Browser scenario limit exceeded",
    );
    await rejects(
      loadScenarios(
        Array.from({ length: 65 }, () => "packages/tooling/src/testing/fixtures/tail.ts"),
      ),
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

test("scenario discovery validates declarations and refuses missing, empty or escaped fixtures", async () => {
  const directory = await mkdtemp("/tmp/opencode/scenario-unit-");
  const previous = process.cwd();
  try {
    process.chdir(directory);
    await mkdir("src", { recursive: true });
    await mkdir("packages/tooling/src/testing/fixtures", { recursive: true });
    await Bun.write("apps/tv/src/valid.browser.tsx", "export {};");
    await Bun.write(
      "packages/tooling/src/testing/fixtures/valid.ts",
      "export const scenarios=[{name:'valid',source:'apps/tv/src/valid.browser.tsx',async setup(){return {url:'about:blank',async run(){},stop(){}}}}];",
    );
    const scenarios = await loadAcceptedScenarios([
      "packages/tooling/src/testing/fixtures/valid.ts",
    ]);
    expect(
      scenarios?.map((entry) => [entry?.module, entry?.scenario?.name, entry?.scenario?.source]),
    ).toEqual([
      ["packages/tooling/src/testing/fixtures/valid.ts", "valid", "apps/tv/src/valid.browser.tsx"],
    ]);
    await rejects(loadScenarios(["packages/tooling/src/testing/fixtures/missing.ts"]));
    await rejects(
      loadScenarios([
        "packages/tooling/src/testing/fixtures/valid.ts",
        "packages/tooling/src/testing/fixtures/valid.ts",
      ]),
      "Duplicate",
    );
    await Bun.write("packages/tooling/src/testing/fixtures/empty.ts", "export const scenarios=[];");
    await rejects(loadScenarios(["packages/tooling/src/testing/fixtures/empty.ts"]));
    await Bun.write(
      "packages/tooling/src/testing/fixtures/invalid.ts",
      "export const scenarios=[{name:'bad',source:'../escape',setup:1}];",
    );
    await rejects(loadScenarios(["packages/tooling/src/testing/fixtures/invalid.ts"]));
    for (const path of [
      "apps/tv/src/../src/valid.browser.tsx",
      "/src/valid.browser.tsx",
      "apps/server/valid.browser.tsx",
    ])
      await rejects(validateFixturePath(path, "browser"));
    for (const path of [
      "packages/tooling/src/testing/fixtures/valid.test.ts",
      "packages/tooling/src/testing/fixtures/../valid.ts",
    ])
      await rejects(validateFixturePath(path, "host"));
    await symlink(`${directory}/apps/tv/src/valid.browser.tsx`, "apps/tv/src/link.browser.tsx");
    await rejects(validateFixturePath("apps/tv/src/link.browser.tsx", "browser"), "regular");
    await mkdir("apps/tv/src/alias-target");
    await Bun.write("apps/tv/src/alias-target/valid.browser.tsx", "export {};");
    await symlink(`${directory}/apps/tv/src/alias-target`, "apps/tv/src/alias", "dir");
    await rejects(validateFixturePath("apps/tv/src/alias/valid.browser.tsx", "browser"), "regular");
    await mkdir("apps/tv/src/directory.browser.tsx");
    await rejects(validateFixturePath("apps/tv/src/directory.browser.tsx", "browser"), "regular");

    for (const path of [
      "apps/tv/src/modules/Launcher_2/nested-view.browser.tsx",
      "apps/tv/src/a.browser.tsx",
    ]) {
      await Bun.write(path, "export {};");
      await validateFixturePath(path, "browser");
    }
    await Bun.write("packages/tooling/src/testing/fixtures/multi-word-fixture.ts", "export {};");
    await validateFixturePath(
      "packages/tooling/src/testing/fixtures/multi-word-fixture.ts",
      "host",
    );

    for (const path of [
      "prefix/src/valid.browser.tsx",
      "apps/tv/src/valid.browser.tsx.extra",
      "apps/tv/src/space dir/valid.browser.tsx",
      "apps/tv/src/invalid!.browser.tsx",
    ]) {
      await Bun.write(path, "export {};");
      await rejects(validateFixturePath(path, "browser"));
    }
    for (const path of [
      "prefix/tools/testing/fixtures/valid.ts",
      "packages/tooling/src/testing/fixtures/valid.ts.extra",
      "packages/tooling/src/testing/fixtures/valid-1.ts",
      "packages/tooling/src/testing/fixtures/INVALID.ts",
    ]) {
      await Bun.write(path, "export {};");
      await rejects(validateFixturePath(path, "host"));
    }

    const setup = "async setup(){return {url:'about:blank',async run(){},stop(){}}}";
    const writeScenario = async (file: string, declaration: string) => {
      const path = `packages/tooling/src/testing/fixtures/${file}.ts`;
      await Bun.write(path, `export const scenarios=[${declaration}];`);
      return path;
    };
    const multiple = await writeScenario(
      "multiple",
      `{name:'multi-part-42',source:'apps/tv/src/modules/Launcher_2/nested-view.browser.tsx',${setup}},` +
        `{name:'${"a".repeat(80)}',source:'apps/tv/src/a.browser.tsx',${setup}}`,
    );
    const registered = await loadAcceptedScenarios([multiple]);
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
        source: "apps/tv/src/modules/Launcher_2/nested-view.browser.tsx",
        setup: "function",
      },
      {
        module: multiple,
        name: "a".repeat(80),
        source: "apps/tv/src/a.browser.tsx",
        setup: "function",
      },
    ]);
    expect(await loadAcceptedScenarios([])).toEqual([]);

    let suffix = "";
    for (const name of ["!valid", "valid!", "a".repeat(81), "", "two--words"]) {
      suffix += "x";
      const path = await writeScenario(
        `invalid-name-${suffix}`,
        `{name:${JSON.stringify(name)},source:'apps/tv/src/valid.browser.tsx',${setup}}`,
      );
      await rejects(loadScenarios([path]));
    }
    const invalidSetup = await writeScenario(
      "invalid-setup",
      "{name:'invalid-setup',source:'apps/tv/src/valid.browser.tsx',setup:1}",
    );
    await rejects(loadScenarios([invalidSetup]));
    for (const source of [
      "apps/tv/src/missing.browser.tsx",
      "apps/tv/src/link.browser.tsx",
      "apps/tv/src/directory.browser.tsx",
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
        `{name:'${name}',source:'apps/tv/src/valid.browser.tsx',${setup}}`,
      );
      await rejects(loadScenarios([path]), `Duplicate browser scenario: ${name}`);
    }
    const duplicate = await writeScenario(
      "duplicate",
      `{name:'valid',source:'apps/tv/src/valid.browser.tsx',${setup}}`,
    );
    await rejects(
      loadScenarios(["packages/tooling/src/testing/fixtures/valid.ts", duplicate]),
      "Duplicate",
    );
  } finally {
    process.chdir(previous);
    await rm(directory, { recursive: true, force: true });
  }
});

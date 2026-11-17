import { afterEach, beforeEach, expect, test } from "bun:test";
// Bun has no temporary-directory, symlink or recursive-removal API.
import { mkdir, mkdtemp, rm, symlink } from "node:fs/promises";
import { selection } from "./selection";

await mkdir("/tmp/opencode", { recursive: true });
let directory: string;
beforeEach(async () => {
  directory = await mkdtemp("/tmp/opencode/mutation-selection-");
  await Bun.write(`${directory}/src/button.tsx`, "export const value = true;");
  await Bun.write(`${directory}/src/button.focus.test.tsx`, "export {};");
  await Bun.write(`${directory}/src/button.test.ts`, "export {};");
});
afterEach(async () => {
  await rm(directory, { recursive: true, force: true });
});

async function rejects(targets: string[], since?: string, message = ""): Promise<void> {
  let failure: unknown;
  try {
    await selection.select(directory, targets, since);
  } catch (error) {
    failure = error;
  }
  expect(failure).toBeInstanceOf(Error);
  expect(String(failure)).toContain(message);
}

test("app-server source uses direct beside-tests without widening exclusions or accepting lookalike roots", async () => {
  await Bun.write(`${directory}/app-server/src/main.ts`, "export const value = true;");
  await Bun.write(`${directory}/app-server/src/main.test.ts`, "export {};");
  await Bun.write(`${directory}/app-server/src/main.socket.test.ts`, "export {};");
  expect(await selection.select(directory, ["app-server/src/main.ts"])).toEqual([
    {
      unit: "app-server/src/main.ts",
      tests: ["app-server/src/main.socket.test.ts", "app-server/src/main.test.ts"],
      mutate: ["app-server/src/main.ts"],
    },
  ]);
  expect((await selection.select(directory, ["app-server/src/main.socket.test.ts"]))[0]?.unit).toBe(
    "app-server/src/main.ts",
  );
  for (const file of [
    "app-server-other/src/main.ts",
    "app-servers/src/main.ts",
    "app-server/src/../main.ts",
    "app-server/src/main.generated.ts",
    "app-server/src/main.d.ts",
    "app-server/src/main.js",
    "app-server/src/main.browser.tsx",
    "app-server/src/generated/main.ts",
    "app-server/src/node_modules/main.ts",
    "app-server/src/fixtures/main.ts",
    "app-server/src/dist/main.ts",
    "app-server/src/coverage/main.ts",
  ])
    await rejects([file], undefined, "Unsupported");
});

test("runtime browser fixture units retain their direct test ownership", async () => {
  await Bun.write(`${directory}/tools/testing/fixtures/host.ts`, "export const value=true;");
  await Bun.write(`${directory}/tools/testing/fixtures/host.test.ts`, "export {};");
  const selected = await selection.select(directory, ["tools/testing/fixtures/host.ts"]);
  expect(selected).toEqual([
    {
      unit: "tools/testing/fixtures/host.ts",
      mutate: ["tools/testing/fixtures/host.ts"],
      tests: ["tools/testing/fixtures/host.test.ts"],
    },
  ]);
  for (const file of [
    "tools/testing/fixtures/invalid.data.ts",
    "tools/testing/fixtures/data/host.ts",
    "tools/lint/fixtures/host.ts",
  ])
    await rejects([file], undefined, "Unsupported");
});

test("selection refuses empty, unsupported, excluded, escaping, symlink and nonexistent paths", async () => {
  for (const file of [
    "native/relay.c",
    "tools/fixtures/a.ts",
    "src/types.d.ts",
    "vendor/a.ts",
    "src/generated/a.ts",
    "src/a.generated.ts",
    "src/__tests__/a.ts",
    "src/__fixtures__/a.ts",
    "src/vendor/a.ts",
    "src/node_modules/a.ts",
    "src/dist/a.ts",
    "src/coverage/a.ts",
    "src/button.test.scenario.ts",
    "outside.ts",
  ]) {
    await Bun.write(`${directory}/${file}`, "export const value = true;");
  }
  await symlink(`${directory}/src/button.tsx`, `${directory}/src/link.ts`);
  for (const targets of [
    [],
    ["../escape.ts"],
    [`${directory}/src/button.tsx`],
    ["src/../outside.ts"],
    ["src/*.ts"],
    ["src/button.tsx:1-2"],
    ["src/no.ts"],
    ["native/relay.c"],
    ["tools/fixtures/a.ts"],
    ["src/types.d.ts"],
    ["vendor/a.ts"],
    ["src/generated/a.ts"],
    ["src/a.generated.ts"],
    ["src/__tests__/a.ts"],
    ["src/__fixtures__/a.ts"],
    ["src/vendor/a.ts"],
    ["src/node_modules/a.ts"],
    ["src/dist/a.ts"],
    ["src/coverage/a.ts"],
    ["src/button.test.scenario.ts"],
    ["src/link.ts"],
    ["src/./button.tsx"],
  ]) {
    await rejects(targets);
  }
});

test("longest basename owns scenarios and missing tests stay observable", async () => {
  await Bun.write(`${directory}/src/button.focus.tsx`, "export const value = true;");
  await Bun.write(`${directory}/src/untested.ts`, "export const value = true;");
  expect(
    await selection.select(directory, [
      "src/button.tsx",
      "src/button.focus.test.tsx",
      "src/untested.ts",
    ]),
  ).toEqual([
    { unit: "src/button.tsx", tests: ["src/button.test.ts"], mutate: ["src/button.tsx"] },
    {
      unit: "src/button.focus.tsx",
      tests: ["src/button.focus.test.tsx"],
      mutate: ["src/button.focus.tsx"],
    },
    { unit: "src/untested.ts", tests: [], mutate: ["src/untested.ts"] },
  ]);
});

test("explicit TSX scenario beside-test selects its owning unit and all direct scenarios", async () => {
  await Bun.write(`${directory}/src/button.tsx`, "export const value = true;");
  await Bun.write(`${directory}/src/button.focus.test.tsx`, "export {};");
  await Bun.write(`${directory}/src/button.test.ts`, "export {};");
  await Bun.write(`${directory}/src/button-extra.test.tsx`, "export {};");
  const result = await selection.select(directory, ["src/button.focus.test.tsx"]);
  expect(result).toEqual([
    {
      unit: "src/button.tsx",
      tests: ["src/button.focus.test.tsx", "src/button.test.ts"],
      mutate: ["src/button.tsx"],
    },
  ]);
});

function git(...args: string[]): void {
  const result = Bun.spawnSync(["git", ...args], {
    cwd: directory,
    stdout: "pipe",
    stderr: "pipe",
  });
  if (result.exitCode !== 0) throw new Error(result.stderr.toString());
}

test("explicit refs select committed, staged, unstaged and untracked production lines", async () => {
  git("init", "-q");
  git("add", ".");
  git("-c", "user.name=Test", "-c", "user.email=test@example.invalid", "commit", "-qm", "base");
  git("tag", "base");
  await Bun.write(`${directory}/src/button.tsx`, "export const value = false;\n");
  git("add", "src/button.tsx");
  git("-c", "user.name=Test", "-c", "user.email=test@example.invalid", "commit", "-qm", "change");
  await Bun.write(
    `${directory}/src/button.tsx`,
    "export const value = false;\nexport const staged = true;\n",
  );
  git("add", "src/button.tsx");
  await Bun.write(
    `${directory}/src/button.tsx`,
    "export const value = false;\nexport const staged = true;\nexport const unstaged = true;\n",
  );
  await Bun.write(`${directory}/src/new.ts`, "export const fresh = true;\n");
  await Bun.write(`${directory}/src/new.test.ts`, "export {};\n");
  expect(await selection.select(directory, [], "base")).toEqual([
    {
      unit: "src/button.tsx",
      tests: ["src/button.focus.test.tsx", "src/button.test.ts"],
      mutate: ["src/button.tsx:1-3"],
    },
    { unit: "src/new.ts", tests: ["src/new.test.ts"], mutate: ["src/new.ts"] },
  ]);
  await rejects([], "not-a-ref", "ref");
  await rejects([], "--all", "ref");
});

test("test-only and deletion-only diffs never claim verification", async () => {
  git("init", "-q");
  await Bun.write(
    `${directory}/src/button.tsx`,
    "export const value = true;\nexport const removed = false;\n",
  );
  git("add", ".");
  git("-c", "user.name=Test", "-c", "user.email=test@example.invalid", "commit", "-qm", "base");
  await Bun.write(`${directory}/src/button.test.ts`, "export const changedTest = true;\n");
  await rejects([], "HEAD", "explicit");
  await rejects(["src/button.tsx"], "HEAD", "No changed production lines");
  await Bun.write(`${directory}/src/button.tsx`, "export const value = true;\n");
  await rejects(["src/button.tsx"], "HEAD", "No changed production lines");
  expect((await selection.select(directory, ["src/button.tsx"]))[0]?.mutate).toEqual([
    "src/button.tsx",
  ]);
});

test("explicit ref targets cannot silently omit an unchanged selected unit", async () => {
  git("init", "-q");
  await Bun.write(`${directory}/src/unchanged.ts`, "export const value = true;");
  git("add", ".");
  git("-c", "user.name=Test", "-c", "user.email=test@example.invalid", "commit", "-qm", "base");
  await Bun.write(`${directory}/src/button.tsx`, "export const value = false;");
  await rejects(["src/button.tsx", "src/unchanged.ts"], "HEAD", "No changed production lines");
});

test("renames select the whole destination and deleted files have no surviving lines", async () => {
  git("init", "-q");
  git("add", ".");
  git("-c", "user.name=Test", "-c", "user.email=test@example.invalid", "commit", "-qm", "base");
  git("mv", "src/button.tsx", "src/renamed.tsx");
  git("mv", "src/button.test.ts", "src/renamed.test.ts");
  git("rm", "src/button.focus.test.tsx");
  expect(await selection.select(directory, [], "HEAD")).toEqual([
    { unit: "src/renamed.tsx", tests: ["src/renamed.test.ts"], mutate: ["src/renamed.tsx:1-1"] },
  ]);
  git("rm", "-f", "src/renamed.tsx", "src/renamed.test.ts");
  await rejects([], "HEAD", "No changed production lines");
});

test("Bun underscore tests are tests, ambiguous owners and symlinked ancestors are refused", async () => {
  await Bun.write(`${directory}/src/button_keyboard_test.tsx`, "export {};");
  await Bun.write(`${directory}/src/button_keyboard.tsx`, "export const value = true;");
  expect((await selection.select(directory, ["src/button_keyboard_test.tsx"]))[0]?.unit).toBe(
    "src/button_keyboard.tsx",
  );
  await Bun.write(`${directory}/src/button.ts`, "export const value = true;");
  await rejects(["src/button.test.ts"], undefined, "Ambiguous");
  await symlink(`${directory}/src`, `${directory}/tools`, "dir");
  await rejects(["tools/button.ts"], undefined, "Symlink");
});

test("explicit scenario files belong to their unit without entering default Bun discovery", async () => {
  await Bun.write(`${directory}/src/button.scenario.tsx`, "export {};");
  await Bun.write(`${directory}/src/button.keyboard.scenarios.ts`, "export {};");
  expect((await selection.select(directory, ["src/button.scenario.tsx"]))[0]?.tests).toEqual([
    "src/button.focus.test.tsx",
    "src/button.keyboard.scenarios.ts",
    "src/button.scenario.tsx",
    "src/button.test.ts",
  ]);
});

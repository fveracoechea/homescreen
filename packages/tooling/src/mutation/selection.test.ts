import { afterEach, beforeEach, expect, test } from "bun:test";
// Bun has no temporary-directory, symlink or recursive-removal API.
import { mkdir, mkdtemp, rm, symlink } from "node:fs/promises";
import { selection } from "./selection";

await mkdir("/tmp/opencode", { recursive: true });
let directory: string;
beforeEach(async () => {
  directory = await mkdtemp("/tmp/opencode/mutation-selection-");
  await Bun.write(`${directory}/apps/tv/src/button.tsx`, "export const value = true;");
  await Bun.write(`${directory}/apps/tv/src/button.focus.test.tsx`, "export {};");
  await Bun.write(`${directory}/apps/tv/src/button.test.ts`, "export {};");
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
  await Bun.write(`${directory}/apps/server/src/main.ts`, "export const value = true;");
  await Bun.write(`${directory}/apps/server/src/main.test.ts`, "export {};");
  await Bun.write(`${directory}/apps/server/src/main.socket.test.ts`, "export {};");
  expect(await selection.select(directory, ["apps/server/src/main.ts"])).toEqual([
    {
      unit: "apps/server/src/main.ts",
      tests: ["apps/server/src/main.socket.test.ts", "apps/server/src/main.test.ts"],
      mutate: ["apps/server/src/main.ts"],
    },
  ]);
  expect(
    (await selection.select(directory, ["apps/server/src/main.socket.test.ts"]))[0]?.unit,
  ).toBe("apps/server/src/main.ts");
  for (const file of [
    "app-server-other/src/main.ts",
    "app-servers/src/main.ts",
    "apps/server/src/../main.ts",
    "apps/server/src/main.generated.ts",
    "apps/server/src/main.d.ts",
    "apps/server/src/main.js",
    "apps/server/src/main.browser.tsx",
    "apps/server/src/generated/main.ts",
    "apps/server/src/node_modules/main.ts",
    "apps/server/src/fixtures/main.ts",
    "apps/server/src/dist/main.ts",
    "apps/server/src/coverage/main.ts",
  ])
    await rejects([file], undefined, "Unsupported");
});

test("runtime browser fixture units retain their direct test ownership", async () => {
  await Bun.write(
    `${directory}/packages/tooling/src/testing/fixtures/host.ts`,
    "export const value=true;",
  );
  await Bun.write(`${directory}/packages/tooling/src/testing/fixtures/host.test.ts`, "export {};");
  const selected = await selection.select(directory, [
    "packages/tooling/src/testing/fixtures/host.ts",
  ]);
  expect(selected).toEqual([
    {
      unit: "packages/tooling/src/testing/fixtures/host.ts",
      mutate: ["packages/tooling/src/testing/fixtures/host.ts"],
      tests: ["packages/tooling/src/testing/fixtures/host.test.ts"],
    },
  ]);
  for (const file of [
    "packages/tooling/src/testing/fixtures/invalid.data.ts",
    "packages/tooling/src/testing/fixtures/data/host.ts",
    "packages/tooling/src/lint/fixtures/host.ts",
  ])
    await rejects([file], undefined, "Unsupported");
});

test("selection refuses empty, unsupported, excluded, escaping, symlink and nonexistent paths", async () => {
  for (const file of [
    "native/relay.c",
    "packages/tooling/src/fixtures/a.ts",
    "apps/tv/src/types.d.ts",
    "vendor/a.ts",
    "apps/tv/src/generated/a.ts",
    "apps/tv/src/a.generated.ts",
    "apps/tv/src/__tests__/a.ts",
    "apps/tv/src/__fixtures__/a.ts",
    "apps/tv/src/vendor/a.ts",
    "apps/tv/src/node_modules/a.ts",
    "apps/tv/src/dist/a.ts",
    "apps/tv/src/coverage/a.ts",
    "apps/tv/src/button.test.scenario.ts",
    "outside.ts",
  ]) {
    await Bun.write(`${directory}/${file}`, "export const value = true;");
  }
  await symlink(`${directory}/apps/tv/src/button.tsx`, `${directory}/apps/tv/src/link.ts`);
  for (const targets of [
    [],
    ["../escape.ts"],
    [`${directory}/apps/tv/src/button.tsx`],
    ["apps/tv/src/../outside.ts"],
    ["apps/tv/src/*.ts"],
    ["apps/tv/src/button.tsx:1-2"],
    ["apps/tv/src/no.ts"],
    ["native/relay.c"],
    ["packages/tooling/src/fixtures/a.ts"],
    ["apps/tv/src/types.d.ts"],
    ["vendor/a.ts"],
    ["apps/tv/src/generated/a.ts"],
    ["apps/tv/src/a.generated.ts"],
    ["apps/tv/src/__tests__/a.ts"],
    ["apps/tv/src/__fixtures__/a.ts"],
    ["apps/tv/src/vendor/a.ts"],
    ["apps/tv/src/node_modules/a.ts"],
    ["apps/tv/src/dist/a.ts"],
    ["apps/tv/src/coverage/a.ts"],
    ["apps/tv/src/button.test.scenario.ts"],
    ["apps/tv/src/link.ts"],
    ["apps/tv/src/./button.tsx"],
  ]) {
    await rejects(targets);
  }
});

test("longest basename owns scenarios and missing tests stay observable", async () => {
  await Bun.write(`${directory}/apps/tv/src/button.focus.tsx`, "export const value = true;");
  await Bun.write(`${directory}/apps/tv/src/untested.ts`, "export const value = true;");
  expect(
    await selection.select(directory, [
      "apps/tv/src/button.tsx",
      "apps/tv/src/button.focus.test.tsx",
      "apps/tv/src/untested.ts",
    ]),
  ).toEqual([
    {
      unit: "apps/tv/src/button.tsx",
      tests: ["apps/tv/src/button.test.ts"],
      mutate: ["apps/tv/src/button.tsx"],
    },
    {
      unit: "apps/tv/src/button.focus.tsx",
      tests: ["apps/tv/src/button.focus.test.tsx"],
      mutate: ["apps/tv/src/button.focus.tsx"],
    },
    { unit: "apps/tv/src/untested.ts", tests: [], mutate: ["apps/tv/src/untested.ts"] },
  ]);
});

test("explicit TSX scenario beside-test selects its owning unit and all direct scenarios", async () => {
  await Bun.write(`${directory}/apps/tv/src/button.tsx`, "export const value = true;");
  await Bun.write(`${directory}/apps/tv/src/button.focus.test.tsx`, "export {};");
  await Bun.write(`${directory}/apps/tv/src/button.test.ts`, "export {};");
  await Bun.write(`${directory}/apps/tv/src/button-extra.test.tsx`, "export {};");
  const result = await selection.select(directory, ["apps/tv/src/button.focus.test.tsx"]);
  expect(result).toEqual([
    {
      unit: "apps/tv/src/button.tsx",
      tests: ["apps/tv/src/button.focus.test.tsx", "apps/tv/src/button.test.ts"],
      mutate: ["apps/tv/src/button.tsx"],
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
  await Bun.write(`${directory}/apps/tv/src/button.tsx`, "export const value = false;\n");
  git("add", "apps/tv/src/button.tsx");
  git("-c", "user.name=Test", "-c", "user.email=test@example.invalid", "commit", "-qm", "change");
  await Bun.write(
    `${directory}/apps/tv/src/button.tsx`,
    "export const value = false;\nexport const staged = true;\n",
  );
  git("add", "apps/tv/src/button.tsx");
  await Bun.write(
    `${directory}/apps/tv/src/button.tsx`,
    "export const value = false;\nexport const staged = true;\nexport const unstaged = true;\n",
  );
  await Bun.write(`${directory}/apps/tv/src/new.ts`, "export const fresh = true;\n");
  await Bun.write(`${directory}/apps/tv/src/new.test.ts`, "export {};\n");
  expect(await selection.select(directory, [], "base")).toEqual([
    {
      unit: "apps/tv/src/button.tsx",
      tests: ["apps/tv/src/button.focus.test.tsx", "apps/tv/src/button.test.ts"],
      mutate: ["apps/tv/src/button.tsx:1-3"],
    },
    {
      unit: "apps/tv/src/new.ts",
      tests: ["apps/tv/src/new.test.ts"],
      mutate: ["apps/tv/src/new.ts"],
    },
  ]);
  await rejects([], "not-a-ref", "ref");
  await rejects([], "--all", "ref");
});

test("test-only and deletion-only diffs never claim verification", async () => {
  git("init", "-q");
  await Bun.write(
    `${directory}/apps/tv/src/button.tsx`,
    "export const value = true;\nexport const removed = false;\n",
  );
  git("add", ".");
  git("-c", "user.name=Test", "-c", "user.email=test@example.invalid", "commit", "-qm", "base");
  await Bun.write(`${directory}/apps/tv/src/button.test.ts`, "export const changedTest = true;\n");
  await rejects([], "HEAD", "explicit");
  await rejects(["apps/tv/src/button.tsx"], "HEAD", "No changed production lines");
  await Bun.write(`${directory}/apps/tv/src/button.tsx`, "export const value = true;\n");
  await rejects(["apps/tv/src/button.tsx"], "HEAD", "No changed production lines");
  expect((await selection.select(directory, ["apps/tv/src/button.tsx"]))[0]?.mutate).toEqual([
    "apps/tv/src/button.tsx",
  ]);
});

test("explicit ref targets cannot silently omit an unchanged selected unit", async () => {
  git("init", "-q");
  await Bun.write(`${directory}/apps/tv/src/unchanged.ts`, "export const value = true;");
  git("add", ".");
  git("-c", "user.name=Test", "-c", "user.email=test@example.invalid", "commit", "-qm", "base");
  await Bun.write(`${directory}/apps/tv/src/button.tsx`, "export const value = false;");
  await rejects(
    ["apps/tv/src/button.tsx", "apps/tv/src/unchanged.ts"],
    "HEAD",
    "No changed production lines",
  );
});

test("renames select the whole destination and deleted files have no surviving lines", async () => {
  git("init", "-q");
  git("add", ".");
  git("-c", "user.name=Test", "-c", "user.email=test@example.invalid", "commit", "-qm", "base");
  git("mv", "apps/tv/src/button.tsx", "apps/tv/src/renamed.tsx");
  git("mv", "apps/tv/src/button.test.ts", "apps/tv/src/renamed.test.ts");
  git("rm", "apps/tv/src/button.focus.test.tsx");
  expect(await selection.select(directory, [], "HEAD")).toEqual([
    {
      unit: "apps/tv/src/renamed.tsx",
      tests: ["apps/tv/src/renamed.test.ts"],
      mutate: ["apps/tv/src/renamed.tsx:1-1"],
    },
  ]);
  git("rm", "-f", "apps/tv/src/renamed.tsx", "apps/tv/src/renamed.test.ts");
  await rejects([], "HEAD", "No changed production lines");
});

test("Bun underscore tests are tests, ambiguous owners and symlinked ancestors are refused", async () => {
  await Bun.write(`${directory}/apps/tv/src/button_keyboard_test.tsx`, "export {};");
  await Bun.write(`${directory}/apps/tv/src/button_keyboard.tsx`, "export const value = true;");
  expect(
    (await selection.select(directory, ["apps/tv/src/button_keyboard_test.tsx"]))[0]?.unit,
  ).toBe("apps/tv/src/button_keyboard.tsx");
  await Bun.write(`${directory}/apps/tv/src/button.ts`, "export const value = true;");
  await rejects(["apps/tv/src/button.test.ts"], undefined, "Ambiguous");
  await mkdir(`${directory}/packages/tooling`, { recursive: true });
  await symlink(`${directory}/apps/tv/src`, `${directory}/packages/tooling/src`, "dir");
  await rejects(["packages/tooling/src/button.ts"], undefined, "Symlink");
});

test("explicit scenario files belong to their unit without entering default Bun discovery", async () => {
  await Bun.write(`${directory}/apps/tv/src/button.scenario.tsx`, "export {};");
  await Bun.write(`${directory}/apps/tv/src/button.keyboard.scenarios.ts`, "export {};");
  expect(
    (await selection.select(directory, ["apps/tv/src/button.scenario.tsx"]))[0]?.tests,
  ).toEqual([
    "apps/tv/src/button.focus.test.tsx",
    "apps/tv/src/button.keyboard.scenarios.ts",
    "apps/tv/src/button.scenario.tsx",
    "apps/tv/src/button.test.ts",
  ]);
});

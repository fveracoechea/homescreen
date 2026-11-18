import { expect, test } from "bun:test";
import { mutationBudget } from "./budget";

function budgetOrRejection(args: readonly string[]) {
  try {
    return mutationBudget(args);
  } catch (error) {
    if (
      !(error instanceof Error) ||
      error.message !== "--browser-tools requires one literal browser-tool unit"
    )
      throw error;
    return error.message;
  }
}

test("ordinary mutation budgets remain unchanged", () => {
  expect(budgetOrRejection(["apps/tv/src/main.tsx"])).toEqual({
    args: ["apps/tv/src/main.tsx"],
    testDeadline: 2000,
    runDeadline: 120000,
  });
});

test("longer mutation budgets require one explicitly selected browser tool", () => {
  for (const unit of [
    ...["browser", "browser-case", "browser-session", "scenario", "process"].map(
      (name) => `packages/tooling/src/testing/${name}.ts`,
    ),
    "apps/server/src/testing-tls.ts",
  ])
    expect(budgetOrRejection(["--browser-tools", unit])).toEqual({
      args: [unit],
      testDeadline: 10000,
      runDeadline: 1200000,
    });
  for (const name of ["host", "home-control", "home-control-wire"])
    expect(
      budgetOrRejection(["--browser-tools", `packages/tooling/src/testing/fixtures/${name}.ts`]),
    ).toEqual({
      args: [`packages/tooling/src/testing/fixtures/${name}.ts`],
      testDeadline: 10000,
      runDeadline: 1200000,
    });
  for (const args of [
    ["--browser-tools"],
    ["--browser-tools", "packages/tooling/src/testing/tls.ts"],
    ["--browser-tools", "apps/tv/src/main.tsx"],
    ["--browser-tools", "packages/tooling/src/testing/*.ts"],
    ["--browser-tools", "packages/tooling/src/testing/browser-session.test.ts"],
    ["--browser-tools", "packages/tooling/src/testing/browser-session.helper.ts"],
    ["--browser-tools", "packages/tooling/src/testing/../testing/browser-session.ts"],
    [
      "--browser-tools",
      "packages/tooling/src/testing/browser-session.ts",
      "packages/tooling/src/testing/browser.ts",
    ],
    ["--browser-tools", "--since", "main"],
    [
      "--browser-tools",
      "packages/tooling/src/testing/browser.ts",
      "packages/tooling/src/testing/tls.ts",
    ],
    ["--browser-tools", "packages/tooling/src/testing/fixtures/host.test.ts"],
    ["--browser-tools", "packages/tooling/src/testing/fixtures/host.data.ts"],
    ["--browser-tools", "packages/tooling/src/testing/fixtures/data/host.ts"],
    ["--browser-tools", "packages/tooling/src/testing/fixtures/bad--name.ts"],
    ["--browser-tools", "packages/tooling/src/testing/fixtures/bad_name.ts"],
    ["--browser-tools", "packages/tooling/src/testing/fixtures/../host.ts"],
    ["--browser-tools", "other/tools/testing/fixtures/host.ts"],
    ["--browser-tools", "packages/tooling/src/testing/fixtures/host.ts.extra"],
  ])
    expect(() => mutationBudget(args)).toThrow(
      "--browser-tools requires one literal browser-tool unit",
    );
});

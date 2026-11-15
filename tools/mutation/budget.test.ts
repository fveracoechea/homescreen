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
  expect(budgetOrRejection(["src/main.tsx"])).toEqual({
    args: ["src/main.tsx"],
    testDeadline: 2000,
    runDeadline: 120000,
  });
});

test("longer mutation budgets require one explicitly selected browser tool", () => {
  for (const unit of ["browser", "browser-case", "browser-session", "scenario", "tls", "process"])
    expect(budgetOrRejection(["--browser-tools", `tools/testing/${unit}.ts`])).toEqual({
      args: [`tools/testing/${unit}.ts`],
      testDeadline: 10000,
      runDeadline: 1200000,
    });
  for (const name of ["host", "home-control", "home-control-wire"])
    expect(budgetOrRejection(["--browser-tools", `tools/testing/fixtures/${name}.ts`])).toEqual({
      args: [`tools/testing/fixtures/${name}.ts`],
      testDeadline: 10000,
      runDeadline: 1200000,
    });
  for (const args of [
    ["--browser-tools"],
    ["--browser-tools", "src/main.tsx"],
    ["--browser-tools", "tools/testing/*.ts"],
    ["--browser-tools", "tools/testing/browser-session.test.ts"],
    ["--browser-tools", "tools/testing/browser-session.helper.ts"],
    ["--browser-tools", "tools/testing/../testing/browser-session.ts"],
    ["--browser-tools", "tools/testing/browser-session.ts", "tools/testing/browser.ts"],
    ["--browser-tools", "--since", "main"],
    ["--browser-tools", "tools/testing/browser.ts", "tools/testing/tls.ts"],
    ["--browser-tools", "tools/testing/fixtures/host.test.ts"],
    ["--browser-tools", "tools/testing/fixtures/host.data.ts"],
    ["--browser-tools", "tools/testing/fixtures/data/host.ts"],
    ["--browser-tools", "tools/testing/fixtures/bad--name.ts"],
    ["--browser-tools", "tools/testing/fixtures/bad_name.ts"],
    ["--browser-tools", "tools/testing/fixtures/../host.ts"],
    ["--browser-tools", "other/tools/testing/fixtures/host.ts"],
    ["--browser-tools", "tools/testing/fixtures/host.ts.extra"],
  ])
    expect(() => mutationBudget(args)).toThrow(
      "--browser-tools requires one literal browser-tool unit",
    );
});

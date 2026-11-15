import { expect, test } from "bun:test";
import { mutationBudget } from "./budget";

test("ordinary mutation budgets remain unchanged", () => {
  expect(mutationBudget(["src/main.tsx"])).toEqual({
    args: ["src/main.tsx"],
    testDeadline: 2000,
    runDeadline: 120000,
  });
});

test("longer mutation budgets require one explicitly selected browser tool", () => {
  for (const unit of ["browser", "browser-case", "scenario", "tls", "process"])
    expect(mutationBudget(["--browser-tools", `tools/testing/${unit}.ts`])).toEqual({
      args: [`tools/testing/${unit}.ts`],
      testDeadline: 10000,
      runDeadline: 1200000,
    });
  for (const args of [
    ["--browser-tools"],
    ["--browser-tools", "src/main.tsx"],
    ["--browser-tools", "tools/testing/*.ts"],
    ["--browser-tools", "--since", "main"],
    ["--browser-tools", "tools/testing/browser.ts", "tools/testing/tls.ts"],
  ])
    expect(() => mutationBudget(args)).toThrow("one literal browser-tool");
});

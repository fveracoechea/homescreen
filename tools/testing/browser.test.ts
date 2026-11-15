import { expect, test } from "bun:test";
import { selectFixtures, runCase } from "./browser";
// Bun has no directory lifecycle API.
import { mkdtemp, rm } from "node:fs/promises";

test("the browser command refuses empty or unsupported fixture discovery", () => {
  expect(() => selectFixtures([])).toThrow("No browser fixtures");
  expect(() => selectFixtures(["src/unknown.browser.tsx"])).toThrow("Unsupported browser fixture");
  expect(selectFixtures(["src/components/button.browser.tsx", "src/App.browser.tsx"])).toEqual([
    { source: "src/components/button.browser.tsx", kind: "button" },
    { source: "src/App.browser.tsx", kind: "compatibility" },
  ]);
  expect(
    selectFixtures(["src/modules/example.browser.tsx"], ["src/modules/example.browser.tsx"]),
  ).toEqual([{ source: "src/modules/example.browser.tsx", kind: "scenario" }]);
});

test("the browser runner preserves real child failures and removes its profile and home", async () => {
  const directory = await mkdtemp("/tmp/opencode/browser-unit-");
  try {
    await Bun.write(`${directory}/index.html`, "<!doctype html><h1>Runner fixture</h1>");
    const result = await runCase(
      "failure",
      Bun.pathToFileURL(`${directory}/index.html`).href,
      `${directory}/case`,
    );
    expect(result.exit).toBe(1);
    expect(result.timedOut).toBe(false);
    expect(await Bun.file(`${directory}/case/failure.json`).text()).toContain("injected failure");
    expect(await Bun.file(`${directory}/case/failure.png`).exists()).toBe(true);
    expect(await Bun.file(`${directory}/case/process.log`).text()).toContain("injected failure");
    expect(await Bun.file(`${directory}/case/result.json`).json()).toEqual(result);
    expect(await Bun.file(`${directory}/case/home`).exists()).toBe(false);
    expect(await Bun.file(`${directory}/case/profile`).exists()).toBe(false);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

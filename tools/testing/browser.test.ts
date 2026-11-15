import { expect, test } from "bun:test";
import { selectFixtures } from "./browser";

test("the browser command refuses empty or unsupported fixture discovery", () => {
  expect(() => selectFixtures([])).toThrow("No browser fixtures");
  expect(() => selectFixtures(["src/unknown.browser.tsx"])).toThrow("Unsupported browser fixture");
  expect(selectFixtures(["src/components/button.browser.tsx", "src/App.browser.tsx"])).toEqual([
    { source: "src/components/button.browser.tsx", kind: "button" },
    { source: "src/App.browser.tsx", kind: "compatibility" },
  ]);
});

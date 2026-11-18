import { expect, test } from "bun:test";
import { Lists } from "./main";

test("list title selection tolerates source-optional data without changing the cached response", () => {
  const data = { results: [{ title: "Saved movie" }, {}] };
  expect(Lists.selectors.titles(data)).toEqual(["Saved movie", "Untitled item"]);
  expect(data).toEqual({ results: [{ title: "Saved movie" }, {}] });
  expect(Lists.selectors.titles({})).toEqual([]);
});

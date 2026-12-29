import { expect, test } from "bun:test";
import { ExploreSearch } from "./main";

test("changing filters starts at page one and ignores a pending append from page two", () => {
  const loaded = { kind: "tv", query: "old", page: "2" } as const;
  const append = ExploreSearch.navigation({ type: "append-page", page: 2 });
  expect(append.search(loaded)).toEqual({ ...loaded, page: "3" });

  const replace = ExploreSearch.navigation({ type: "change-controls", patch: { query: "new" } });
  const current = replace.search(loaded);
  expect(ExploreSearch.resolve(current).query).toBe("new");
  expect(ExploreSearch.page(current)).toBe(1);
  expect(append.search(current)).toBe(current);
});

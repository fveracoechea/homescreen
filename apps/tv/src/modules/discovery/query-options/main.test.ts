import { expect, test } from "bun:test";
import { queryOptions } from "./main";

test("US is the default discovery region without collapsing other regions in the cache", () => {
  const input = { section: "popular", category: "rent" } as const;
  expect(queryOptions.rail(input).queryKey).toEqual(
    queryOptions.rail({ ...input, region: "US" }).queryKey,
  );
  expect(queryOptions.rail(input).queryKey).not.toEqual(
    queryOptions.rail({ ...input, region: "CA" }).queryKey,
  );
});

import { expect, test } from "bun:test";
import { categories } from "./main";

test("default rails use the first tab in each collection", () => {
  expect(categories.resolve({})).toEqual({
    trending: "today",
    trailers: "popular",
    popular: "streaming",
  });
  expect(categories.resolve({ trending: "week", popular: "rent" }).popular).toBe("rent");
});

import { expect, test } from "bun:test";
import { catalogOutput, catalogQuery, filmParams, filmQuery, liveAvailability } from "./schemas";

test("owned live contracts reject caller authority and malformed browser data", () => {
  expect(catalogQuery.parse({})).toEqual({ category: "trending" });
  expect(filmQuery.parse({})).toEqual({ region: "US" });
  expect(filmParams.safeParse({ id: "../11" }).success).toBe(false);
  expect(catalogQuery.safeParse({ category: "popular", api_key: "secret" }).success).toBe(false);
  expect(catalogOutput.safeParse({ source: "live", items: [{ id: 11 }] }).success).toBe(false);
  expect(
    liveAvailability.safeParse({
      link: "https://evil.example",
      flatrate: [],
      rent: [],
      buy: [],
      free: [],
      ads: [],
    }).success,
  ).toBe(false);
});

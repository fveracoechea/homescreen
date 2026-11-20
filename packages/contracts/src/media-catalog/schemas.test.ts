import { expect, test } from "bun:test";
import {
  catalogOutput,
  catalogQuery,
  filmParams,
  filmQuery,
  liveAvailability,
  discoveryQuery,
} from "./schemas";

test("owned live contracts reject caller authority and malformed browser data", () => {
  expect(catalogQuery.parse({})).toEqual({ category: "trending" });
  expect(discoveryQuery.parse({ section: "trending", category: "today" })).toEqual({
    section: "trending",
    category: "today",
    region: "US",
  });
  expect(discoveryQuery.safeParse({ section: "popular", category: "today" }).success).toBe(false);
  expect(discoveryQuery.safeParse({ section: "trending", category: "rent" }).success).toBe(false);
  expect(discoveryQuery.safeParse({ section: "popular", category: "popular" }).success).toBe(false);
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

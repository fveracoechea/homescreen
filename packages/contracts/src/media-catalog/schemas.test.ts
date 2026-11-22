import { expect, test } from "bun:test";
import {
  CatalogOutput,
  CatalogQuery,
  FilmParams,
  FilmQuery,
  LiveAvailability,
  DiscoveryQuery,
} from "./schemas";

test("owned live contracts reject caller authority and malformed browser data", () => {
  expect(CatalogQuery.parse({})).toEqual({ category: "trending" });
  expect(DiscoveryQuery.parse({ section: "trending", category: "today" })).toEqual({
    section: "trending",
    category: "today",
    region: "US",
  });
  expect(DiscoveryQuery.safeParse({ section: "popular", category: "today" }).success).toBe(false);
  expect(DiscoveryQuery.safeParse({ section: "trending", category: "rent" }).success).toBe(false);
  expect(DiscoveryQuery.safeParse({ section: "popular", category: "popular" }).success).toBe(false);
  expect(FilmQuery.parse({})).toEqual({ region: "US" });
  expect(FilmParams.safeParse({ id: "../11" }).success).toBe(false);
  expect(CatalogQuery.safeParse({ category: "popular", api_key: "secret" }).success).toBe(false);
  expect(CatalogOutput.safeParse({ source: "live", items: [{ id: 11 }] }).success).toBe(false);
  expect(
    LiveAvailability.safeParse({
      link: "https://evil.example",
      flatrate: [],
      rent: [],
      buy: [],
      free: [],
      ads: [],
    }).success,
  ).toBe(false);
});

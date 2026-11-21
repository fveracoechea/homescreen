import { expect, test } from "bun:test";
import { parseFavorite, parseFavorites } from "./policy";

test("configured names and app IDs are trimmed, bounded text, not an installed-app catalog", () => {
  expect(parseFavorite({ name: " <b>App</b> ", appId: " arbitrary:id " })).toEqual({
    name: "<b>App</b>",
    appId: "arbitrary:id",
  });
  expect(parseFavorite({ name: "n".repeat(80), appId: "i".repeat(256) })).toEqual({
    name: "n".repeat(80),
    appId: "i".repeat(256),
  });
  for (const favorite of [
    { name: " ", appId: "id" },
    { name: "App", appId: " " },
    { name: "n".repeat(81), appId: "id" },
    { name: "App", appId: "i".repeat(257) },
    { name: "App\u0000", appId: "id" },
    { name: "\u0000App", appId: "id" },
    { name: "App", appId: "two ids" },
    { name: "App", appId: "id\u007f" },
    { name: "App", appId: "id", extra: true },
  ])
    expect(() => parseFavorite(favorite)).toThrow();
});

test("version one permits at most 32 unique configured favorites and rejects unknown shapes", () => {
  const favorites = Array.from({ length: 32 }, (_, index) => ({
    name: "App",
    appId: `id.${index}`,
  }));
  expect(parseFavorites({ version: 1, favorites }).favorites).toHaveLength(32);
  expect(parseFavorites({ version: 1, favorites: [] }).favorites).toEqual([]);
  for (const value of [
    null,
    {},
    [],
    { version: 2, favorites: [] },
    { version: "1", favorites: [] },
    { version: 1, favorites, extra: true },
    { version: 1, favorites: [...favorites, { name: "App", appId: "extra" }] },
    {
      version: 1,
      favorites: [
        { name: "A", appId: "id" },
        { name: "B", appId: " id " },
      ],
    },
    { version: 1, favorites: [{ name: "A", appId: "" }] },
  ])
    expect(() => parseFavorites(value)).toThrow();
});

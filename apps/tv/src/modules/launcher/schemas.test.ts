import { expect, test } from "bun:test";
import { parseFavorite, type Favorite } from "./schemas";

test("configured names and app IDs are trimmed, bounded text, not an installed-app catalog", () => {
  expect(parseFavorite({ name: " <b>App</b> ", appId: " arbitrary:id " })).toEqual<Favorite>({
    name: "<b>App</b>",
    appId: "arbitrary:id",
  });
  expect(parseFavorite({ name: "n".repeat(80), appId: "i".repeat(256) })).toEqual<Favorite>({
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

import { expect, test } from "bun:test";
import { Schema } from "effect";
import { DiscoveryOutput as LegacyDiscoveryOutput } from "../media-catalog/schemas";
import { DiscoveryOutput } from "./main";

const card = {
  id: 1,
  title: "Title",
  overview: "",
  year: "2026",
  artwork: "https://image.tmdb.org/t/p/w780/Backdrop.jpg",
  poster: "https://image.tmdb.org/t/p/w500/Cover.webp",
  kind: "movie",
  trailer: { key: "AbCdEfGhI_1", name: "Official trailer" },
};
const decode = Schema.decodeUnknownOption(DiscoveryOutput, { onExcessProperty: "error" });

test.each([
  ["valid image URLs", { ...card }, true],
  ["relative image", { ...card, poster: "/Cover.webp" }, false],
  ["foreign image host", { ...card, poster: "https://example.invalid/t/p/w500/Cover.webp" }, false],
  [
    "unsupported size",
    { ...card, poster: "https://image.tmdb.org/t/p/original/Cover.webp" },
    false,
  ],
  ["image query", { ...card, artwork: `${card.artwork}?size=780` }, false],
  ["ID outside the safe integer range", { ...card, id: Number.MAX_SAFE_INTEGER + 1 }, false],
  ["empty title", { ...card, title: "" }, false],
  [
    "maximum field lengths",
    {
      ...card,
      title: "x".repeat(500),
      overview: "x".repeat(20000),
      trailer: { ...card.trailer, name: "x".repeat(500) },
    },
    true,
  ],
  ["oversized title", { ...card, title: "x".repeat(501) }, false],
  ["oversized overview", { ...card, overview: "x".repeat(20001) }, false],
  ["oversized year", { ...card, year: "02026" }, false],
  ["bad trailer key", { ...card, trailer: { ...card.trailer, key: "short" } }, false],
  [
    "oversized trailer name",
    { ...card, trailer: { ...card.trailer, name: "x".repeat(501) } },
    false,
  ],
  ["unexpected field", { ...card, unexpected: true }, false],
])("legacy and RPC Discovery agree on %s", (_scenario, candidate, accepted) => {
  const value = { source: "live", items: [candidate] };
  expect(LegacyDiscoveryOutput.safeParse(value).success).toBe(accepted);
  expect(decode(value)._tag === "Some").toBe(accepted);
});

test.each([
  [20, true],
  [21, false],
])("legacy and RPC Discovery admit %i cards: %s", (length, accepted) => {
  const value = { source: "live", items: Array.from({ length }, () => card) };
  expect(LegacyDiscoveryOutput.safeParse(value).success).toBe(accepted);
  expect(decode(value)._tag === "Some").toBe(accepted);
});

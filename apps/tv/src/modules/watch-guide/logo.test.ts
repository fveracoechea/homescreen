import { expect, test } from "bun:test";
import { logo } from "./logo";

test("provider logos permit only normalized TMDB images", () => {
  expect(logo("/64fLWeSyZ1KQZhIdvTdy4QHeWty.png")).toBeUndefined();
  expect(logo("https://image.tmdb.org/t/p/w185/provider.png")).toBe(
    "https://image.tmdb.org/t/p/w185/provider.png",
  );
  for (const path of [
    null,
    "https://evil.example/logo.png",
    "https://image.tmdb.org.evil.example/t/p/w185/x.png",
    "file:///private/logo.png",
    "https://image.tmdb.org/t/p/w185/x.svg",
  ])
    expect(logo(path)).toBeUndefined();
});

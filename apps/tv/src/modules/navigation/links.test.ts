import { expect, test } from "bun:test";
import { links } from "./links";

test("detail links preserve a local home category and never offer an external return", () => {
  const path = links.detail({ path: "/tv/84773", returnTo: "/?popular=tv", region: "GB" });
  expect(path).toBe("/tv/84773?returnTo=%2F%3Fpopular%3Dtv&region=GB");
  expect(links.home({ returnTo: "/?popular=tv" })).toBe("/?popular=tv");
  expect(links.detail({ path: "/movies/693134" })).toBe("/movies/693134");
  for (const returnTo of [
    "https://evil.test",
    "//evil.test",
    "/settings",
    "/?x=1#hash",
    "/" + "x".repeat(300),
  ])
    expect(links.home({ returnTo })).toBe("/");
});

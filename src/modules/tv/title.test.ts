import { expect, test } from "bun:test";
import { Tv } from "./main";

test("TV titles retain empty names and use a fallback only for an absent name", () => {
  expect(Tv.selectors.title({ name: "Game of Thrones" })).toBe("Game of Thrones");
  expect(Tv.selectors.title({ name: "" })).toBe("");
  expect(Tv.selectors.title({})).toBe("Untitled TV series");
});

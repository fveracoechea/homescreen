import { expect, test } from "bun:test";
import { Movie } from "./main";

test("the title selector uses a present title and labels an omitted optional title", () => {
  expect(Movie.selectors.title({ title: "Star Wars" })).toBe("Star Wars");
  expect(Movie.selectors.title({})).toBe("Untitled movie");
});

import { expect, test } from "bun:test";
import { Movie } from "./main";

test("catalog titles derive a display fallback without changing validated cache values", () => {
  const data = { results: [{ title: "Star Wars" }, {}] };
  expect(Movie.selectors.catalogTitles(data)).toEqual(["Star Wars", "Untitled movie"]);
  expect(data).toEqual({ results: [{ title: "Star Wars" }, {}] });
  expect(Movie.selectors.catalogTitles({})).toEqual([]);
});

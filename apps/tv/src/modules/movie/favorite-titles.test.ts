import { expect, test } from "bun:test";
import { Movie } from "./main";

test("favorite titles preserve order and tolerate source-optional fields without changing wire data", () => {
  const data = { results: [{ title: "First" }, {}, { title: "Last" }] };
  expect(Movie.selectors.favoriteTitles(data)).toEqual(["First", "Untitled movie", "Last"]);
  expect(data).toEqual({ results: [{ title: "First" }, {}, { title: "Last" }] });
  expect(Movie.selectors.favoriteTitles({})).toEqual([]);
});

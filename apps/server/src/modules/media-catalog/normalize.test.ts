import { expect, test } from "bun:test";
import { card, image } from "./normalize";

test("movie artwork stays on TMDB's fixed image origin and incomplete identities fail closed", () => {
  expect(image("/poster.jpg", "w500")).toBe("https://image.tmdb.org/t/p/w500/poster.jpg");
  for (const path of [
    null,
    undefined,
    "https://evil.example/image.jpg",
    "//evil.example/a.jpg",
    "/../secret.jpg",
    "/bad.svg",
    "/a.jpg?token=secret",
  ])
    expect(image(path, "w780")).toBeNull();
  expect(card({ id: 11, title: "Film", poster_path: null, backdrop_path: null })).toEqual({
    id: 11,
    title: "Film",
    overview: "",
    year: "",
    artwork: null,
    poster: null,
  });
  expect(() => card({ title: "Missing identity" })).toThrow();
});

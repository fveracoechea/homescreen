import { expect, test } from "bun:test";
import { card, detail, image } from "./normalize";
import { showDetail } from "./show";

test("movie and series details expose secondary production facts from upstream", () => {
  const production = {
    production_companies: [{ name: "Studio" }, {}],
    production_countries: [{ name: "France" }, {}],
  };
  const input = { credits: {}, videos: {}, providers: {}, region: "US" as const };
  const film = detail({
    ...input,
    film: { id: 11, title: "Film", original_title: "Original film", revenue: 500, ...production },
  }).film;
  expect(film).toMatchObject({
    originalTitle: "Original film",
    revenue: 500,
    productionCompanies: ["Studio"],
    productionCountries: ["France"],
  });
  const show = showDetail({
    ...input,
    certifications: null,
    show: {
      id: 22,
      name: "Series",
      original_name: "Original series",
      networks: [{ name: "Network" }, {}],
      ...production,
    },
  }).show;
  expect(show).toMatchObject({
    originalTitle: "Original series",
    productionCompanies: ["Studio"],
    productionCountries: ["France"],
    networks: ["Network"],
  });
});

test("movie details preserve budget and original language without guessing missing values", () => {
  const input = { credits: {}, videos: {}, providers: {}, region: "US" as const };
  expect(
    detail({
      ...input,
      film: { id: 11, title: "Film", budget: 200000000, original_language: "fr" },
    }).film,
  ).toMatchObject({ budget: 200000000, originalLanguage: "fr" });
  for (const film of [
    { id: 11, title: "Film" },
    { id: 11, title: "Film", budget: 0, original_language: "" },
  ]) {
    expect(detail({ ...input, film }).film).toMatchObject({
      budget: null,
      originalLanguage: null,
    });
  }
});

test("partial upstream scores remain absent rather than becoming zero", () => {
  const input = { credits: {}, videos: {}, providers: {}, region: "US" as const };
  expect(detail({ ...input, film: { id: 11, title: "Film", vote_count: 40 } }).film).toMatchObject({
    rating: null,
    votes: 40,
  });
  expect(detail({ ...input, film: { id: 11, title: "Film", vote_average: 7 } }).film).toMatchObject(
    { rating: 7, votes: null },
  );
  expect(
    detail({ ...input, film: { id: 11, title: "Film", vote_average: 0, vote_count: 40 } }).film,
  ).toMatchObject({ rating: 0, votes: 40 });
});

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

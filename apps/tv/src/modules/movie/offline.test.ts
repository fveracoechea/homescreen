import { expect, test } from "bun:test";
import { offline } from "./offline";

test("offline details validate identifiers and region without coercing malformed input", () => {
  expect(offline.find({ id: "693134" })?.region.code).toBe("US");
  expect(offline.find({ id: "693134", region: "GB" })?.region.name).toBe("United Kingdom");
  for (const id of [undefined, "", "0", "-1", "NaN", "693134junk", "0693134", "1", "1.5"]) {
    expect(offline.find({ id })).toBeUndefined();
  }
  for (const region of ["xx", "us", "", "ZZ"]) {
    expect(offline.find({ id: "693134", region })).toBeUndefined();
  }
});

test("offline snapshots retain cast roles and country-specific categories and sources", () => {
  expect(offline.films.length).toBeGreaterThanOrEqual(6);
  const us = offline.find({ id: "693134" });
  expect(us?.film.title).toBe("Dune: Part Two");
  expect(us?.film.cast[0]?.name).toBe("Timothée Chalamet");
  expect(us?.film.cast[0]?.character).toBe("Paul Atreides");
});

test("providers retain actual regional subscription and transactional categories", () => {
  const us = offline.find({ id: "693134" });
  const gb = offline.find({ id: "693134", region: "GB" });
  expect(us?.availability?.flatrate.some((provider) => provider.name === "HBO Max")).toBe(true);
  expect(us?.availability?.rent.some((provider) => provider.name === "Amazon Video")).toBe(true);
  expect(us?.availability?.flatrate.some((provider) => provider.name === "Amazon Video")).toBe(
    false,
  );
  expect(gb?.availability?.flatrate.some((provider) => provider.name === "Netflix")).toBe(true);
  expect(gb?.availability?.link).toBe(
    "https://www.themoviedb.org/movie/693134-dune-part-two/watch?locale=GB",
  );
});

test("all six films have details in the supported snapshot regions", () => {
  expect(offline.regions.map((region) => region.code)).toEqual(["US", "GB", "CA"]);
  for (const film of offline.films.slice(0, 6)) {
    const details = offline.find({ id: String(film.id) });
    expect(details?.film.cast).toHaveLength(10);
    expect(details?.film.directors.length).toBeGreaterThan(0);
  }
});

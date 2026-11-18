import { expect, test } from "bun:test";
import { catalog } from "./catalog";
import { Movie } from "../movie/main";
import { Tv } from "../tv/main";

test("category snapshots preserve actual distinct source lists and media-specific details", () => {
  const trending = catalog.items({ category: "trending" });
  expect(trending).toHaveLength(6);
  expect(trending.some((item) => item.kind === "tv")).toBe(true);
  const streaming = catalog.items({ category: "streaming" });
  const rentals = catalog.items({ category: "rent" });
  expect(streaming.map((item) => item.id)).not.toEqual(rentals.map((item) => item.id));
  expect(catalog.country.code).toBe("US");
  for (const category of ["trending", "popular", "streaming", "tv", "rent", "theaters"]) {
    for (const item of catalog.items({ category })) {
      const source = item.kind === "movie" ? Movie.offline : Tv.offline;
      expect(source.find({ id: String(item.id) })).toBeDefined();
      expect(item.path).toBe(`/${item.kind === "movie" ? "movies" : "tv"}/${item.id}`);
    }
  }
  expect(catalog.items({ category: "missing" })).toEqual([]);
});

test("upcoming reference title has no invented providers, score, or runtime", () => {
  const details = Movie.offline.find({ id: "1003596" });
  expect(details?.film.status).toBe("Post Production");
  expect(details?.film.releaseDate).toBe("2026-12-16");
  expect(details?.film.votes).toBe(0);
  expect(details?.availability).toBeNull();
  expect(details?.film.trailers.length).toBeGreaterThan(0);
});

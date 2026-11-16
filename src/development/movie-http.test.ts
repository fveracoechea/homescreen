import { expect, test } from "bun:test";
import { http, HttpResponse } from "msw/http";
import { movieFetch } from "./movie-http";

test("the injected HTTP seam matches deterministically and refuses unmatched hosts and methods", async () => {
  const fetch = movieFetch([
    http.get("https://api.themoviedb.org/3/movie/11", () =>
      HttpResponse.json({ title: "Star Wars" }),
    ),
  ]);
  expect(await (await fetch("https://api.themoviedb.org/3/movie/11")).json()).toEqual({
    title: "Star Wars",
  });
  expect(
    await fetch("https://example.invalid/3/movie/11").catch((error: unknown) => error),
  ).toEqual(new Error("Unmatched movie mock request"));
  expect(
    await fetch("https://api.themoviedb.org/3/movie/11", { method: "POST" }).catch(
      (error: unknown) => error,
    ),
  ).toEqual(new Error("Unmatched movie mock request"));
});

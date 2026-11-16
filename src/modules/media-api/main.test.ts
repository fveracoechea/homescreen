import { expect, test } from "bun:test";
import { getResponse } from "msw";
import { http, HttpResponse } from "msw/http";
import { MediaApi } from "./main";
import { movieFetch } from "../../development/movie-http";

test("a restricted movie request validates known response fields through MSW HTTP", async () => {
  const handlers = [
    http.get("https://api.themoviedb.org/3/movie/11", ({ request }) => {
      expect(new URL(request.url).searchParams.get("language")).toBe("en-US");
      return HttpResponse.json({ id: 11, title: "Star Wars", extra: "forward-compatible" });
    }),
  ];
  const api = MediaApi.create({
    fetch: async (url, init) => {
      const response = await getResponse(handlers, new Request(url, init));
      if (!response) throw new Error("Unmatched mock request");
      return response;
    },
  });
  const data = await api.movieDetails({ params: { movie_id: 11 }, query: {} });
  expect(data.title).toBe("Star Wars");
  expect(data.adult).toBeUndefined();
});

test("a missing injected fetch is rejected before Better Fetch can choose live networking", () => {
  // @ts-expect-error Runtime callers must not obtain a live-fetch fallback.
  expect(() => MediaApi.create({ fetch: undefined })).toThrow();
});

test("invalid success fields reject while absent optional fields are not synthesized", async () => {
  const api = MediaApi.create({
    fetch: movieFetch([
      http.get("https://api.themoviedb.org/3/movie/11", () => HttpResponse.json({ title: 42 })),
      http.get("https://api.themoviedb.org/3/movie/12", () => HttpResponse.json({})),
    ]),
  });
  expect(
    await api
      .movieDetails({ params: { movie_id: 11 }, query: {} })
      .catch((error: unknown) => error),
  ).toBeInstanceOf(Error);
  expect(await api.movieDetails({ params: { movie_id: 12 }, query: {} })).toEqual({});
});

test("invalid identifiers and caller HTTP controls fail before the injected HTTP seam", async () => {
  let requests = 0;
  const api = MediaApi.create({
    fetch: async () => {
      requests++;
      throw new Error("Unexpected HTTP");
    },
  });
  expect(
    await api
      .movieDetails({ params: { movie_id: NaN }, query: {} })
      .catch((error: unknown) => error),
  ).toBeInstanceOf(Error);
  const invalid = api.movieDetails({
    params: { movie_id: 11 },
    query: {},
    // @ts-expect-error Only operation inputs and cancellation belong to the caller.
    headers: { authorization: "override" },
  });
  expect(await invalid.catch((error: unknown) => error)).toBeInstanceOf(Error);
  expect(requests).toBe(0);
});

test("MSW unmatched requests fail closed without a native fetch fallback", async () => {
  const api = MediaApi.create({ fetch: movieFetch([]) });
  expect(
    await api
      .movieDetails({ params: { movie_id: 11 }, query: {} })
      .catch((error: unknown) => error),
  ).toMatchObject({ name: "MediaRequestError", kind: "network" });
});

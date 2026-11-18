import { expect, test } from "bun:test";
import { http, HttpResponse } from "msw/http";
import { movieFetch } from "../../development/movie-http";
import { MediaApi } from "./main";

test("bounded movie catalog methods validate their generated schemas and execute only explicit registrations", async () => {
  const captures: URL[] = [];
  const api = MediaApi.create({
    fetch: movieFetch([
      http.get("https://api.themoviedb.org/3/discover/movie", ({ request }) => {
        captures.push(new URL(request.url));
        return HttpResponse.json({ results: [{ genre_ids: [12], title: "Star Wars" }] });
      }),
      http.get("https://api.themoviedb.org/3/search/movie", ({ request }) => {
        captures.push(new URL(request.url));
        return HttpResponse.json({ results: [{ poster_path: null, title: "Fight Club" }] });
      }),
    ]),
  });
  expect(
    (await api.discoverMovies({ query: { with_release_type: "2|3" } })).results?.[0]?.genre_ids,
  ).toEqual([12]);
  expect(
    (await api.searchMovies({ query: { query: "fight & club" } })).results?.[0]?.poster_path,
  ).toBeNull();
  expect(captures[0]?.searchParams.get("with_release_type")).toBe("2|3");
  expect(captures[1]?.searchParams.get("query")).toBe("fight & club");
  expect("searchMulti" in api).toBe(false);
  const controller = new AbortController();
  controller.abort();
  expect(
    await api
      .discoverMovies({ query: {}, signal: controller.signal })
      .catch((error: unknown) => error),
  ).toMatchObject({ name: "AbortError", kind: "cancelled" });
  expect(
    await api
      .searchMovies({ query: { query: "fight" }, signal: controller.signal })
      .catch((error: unknown) => error),
  ).toMatchObject({ name: "AbortError", kind: "cancelled" });
  expect(captures).toHaveLength(2);
});

test("movie rating transport keeps authorization central and preserves optional body contracts", async () => {
  const bodies: string[] = [];
  const api = MediaApi.create({
    syntheticSession: { scope: "alice", accountObjectId: "alice", accessToken: "synthetic-alice" },
    fetch: movieFetch([
      http.post("https://api.themoviedb.org/3/movie/11/rating", async ({ request }) => {
        expect(request.headers.get("authorization")).toBe("Bearer synthetic-alice");
        expect(request.headers.get("content-type")).toContain("application/json");
        bodies.push(await request.text());
        return HttpResponse.json({ status_code: 1 });
      }),
    ]),
  });
  expect(
    await api.addMovieRating({ id: 11, body: { value: 8.5 }, scope: api.session.getSnapshot() }),
  ).toEqual({ status_code: 1 });
  expect(
    await api.addMovieRating({ id: 11, body: undefined, scope: api.session.getSnapshot() }),
  ).toEqual({ status_code: 1 });
  expect(bodies).toEqual(['{"value":8.5}', ""]);
});

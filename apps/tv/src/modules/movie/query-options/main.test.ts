import { expect, test } from "bun:test";
import { QueryClient, QueryObserver } from "@tanstack/preact-query";
import { http, HttpResponse } from "msw/http";
import { Movie } from "../main";
import { MediaApi } from "../../media-api/main";
import { movieFetch } from "../../../development/movie-http";

const client = new QueryClient();

test("selected and unselected movie readers share validated cached data", async () => {
  let requests = 0;
  const source = Movie.create({
    api: MediaApi.create({
      fetch: movieFetch([
        http.get("https://api.themoviedb.org/3/movie/11", ({ request }) => {
          expect(new URL(request.url).searchParams.get("language")).toBe("en-US");
          requests++;
          return HttpResponse.json({ id: 11, title: "Star Wars" });
        }),
      ]),
    }),
  });
  try {
    const data = await client.query(source.$.details({ id: 11 }));
    expect(data.title).toBe("Star Wars");
    const selected = new QueryObserver(
      client,
      source.$.details({ id: 11, select: Movie.selectors.title }),
    );
    expect(selected.getCurrentResult().data).toBe("Star Wars");
    expect(source.$.details({ id: 11 }).queryKey).toEqual(
      source.$.details({ id: 11, select: Movie.selectors.title }).queryKey,
    );
    expect(source.$.details({ id: 11 }).queryKey).toContainEqual({ id: 11, language: "en-US" });
    expect(requests).toBe(1);
    expect(client.getQueryData(source.$.details({ id: 11 }).queryKey)).toEqual({
      id: 11,
      title: "Star Wars",
    });
  } finally {
    client.clear();
  }
});

test("different movie identifiers cannot share the same cached resource", async () => {
  const source = Movie.create({
    api: MediaApi.create({
      fetch: movieFetch([
        http.get("https://api.themoviedb.org/3/movie/11", () =>
          HttpResponse.json({ id: 11, title: "Star Wars" }),
        ),
        http.get("https://api.themoviedb.org/3/movie/12", () =>
          HttpResponse.json({ id: 12, title: "Finding Nemo" }),
        ),
      ]),
    }),
  });
  try {
    expect((await client.query(source.$.details({ id: 11 }))).title).toBe("Star Wars");
    expect((await client.query(source.$.details({ id: 12 }))).title).toBe("Finding Nemo");
    expect(client.getQueryData(source.$.details({ id: 11 }).queryKey)?.title).toBe("Star Wars");
  } finally {
    client.clear();
  }
});

test("the ordinary movie source remains unconfigured", async () => {
  try {
    expect(
      await client.query(Movie.$.details({ id: 11 })).catch((error: unknown) => error),
    ).toEqual(new Error("Movie data source is unconfigured"));
  } finally {
    client.clear();
  }
});

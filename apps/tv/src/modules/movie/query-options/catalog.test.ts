import { expect, test } from "bun:test";
import { QueryClient } from "@tanstack/preact-query";
import { http, HttpResponse } from "msw/http";
import { movieFetch } from "../../../development/movie-http";
import { MediaApi } from "../../media-api/main";
import { Movie } from "../main";
const client = new QueryClient();

for (const status of [401, 404, 429, 503]) {
  test(`search HTTP ${status} rejects locally without retries and permits explicit recovery`, async () => {
    let attempts = 0;
    const movie = Movie.create({
      api: MediaApi.create({
        fetch: movieFetch([
          http.get("https://api.themoviedb.org/3/search/movie", () => {
            attempts++;
            return attempts === 1
              ? HttpResponse.json(
                  { status_message: "unsafe upstream synthetic-secret" },
                  { status },
                )
              : HttpResponse.json({ results: [{ title: "Recovered" }] });
          }),
        ]),
      }),
    });
    try {
      const options = movie.$.search({ query: "fight" });
      const error: unknown = await client.query(options).catch((failure: unknown) => failure);
      expect(error).toMatchObject({ name: "MediaRequestError", kind: "http", status });
      expect(String(error)).not.toContain("unsafe upstream");
      expect(attempts).toBe(1);
      expect((await client.query(options)).results?.[0]?.title).toBe("Recovered");
      expect(attempts).toBe(2);
    } finally {
      movie.dispose();
      client.clear();
    }
  });
}

for (const [name, response, kind] of [
  ["network", () => HttpResponse.error(), "network"],
  [
    "malformed JSON",
    () => new HttpResponse("{bad", { headers: { "content-type": "application/json" } }),
    "invalid_response",
  ],
  [
    "invalid schema",
    () => HttpResponse.json({ results: [{ genre_ids: ["invalid"] }] }),
    "invalid_response",
  ],
] as const) {
  test(`discovery ${name} rejects through real validation instead of empty success`, async () => {
    const movie = Movie.create({
      api: MediaApi.create({
        fetch: movieFetch([http.get("https://api.themoviedb.org/3/discover/movie", response)]),
      }),
    });
    try {
      const error: unknown = await client
        .query(movie.$.discover({}))
        .catch((failure: unknown) => failure);
      expect(error).toMatchObject({ name: "MediaRequestError", kind });
      expect(client.getQueryData(movie.$.discover({}).queryKey)).toBeUndefined();
    } finally {
      movie.dispose();
      client.clear();
    }
  });
}

test("catalog reads remain unconfigured by default", async () => {
  try {
    expect(await client.query(Movie.$.discover({})).catch((error: unknown) => error)).toEqual(
      new Error("Movie data source is unconfigured"),
    );
    expect(
      await client.query(Movie.$.search({ query: "fight" })).catch((error: unknown) => error),
    ).toEqual(new Error("Movie data source is unconfigured"));
  } finally {
    client.clear();
  }
});

test("movie search keeps encoded required terms, pagination and nullable images without response defaults", async () => {
  const requests: URL[] = [];
  const movie = Movie.create({
    api: MediaApi.create({
      fetch: movieFetch([
        http.get("https://api.themoviedb.org/3/search/movie", ({ request }) => {
          requests.push(new URL(request.url));
          return HttpResponse.json({
            results: [
              { title: "Fight Club", poster_path: null, backdrop_path: null, genre_ids: [18] },
            ],
          });
        }),
      ]),
    }),
  });
  try {
    const result = await client.query(
      movie.$.search({ query: "fight & club/é?", page: 2, language: "fr-FR" }),
    );
    expect(result.results?.[0]?.poster_path).toBeNull();
    expect(result.page).toBeUndefined();
    expect(requests[0]?.searchParams.get("query")).toBe("fight & club/é?");
    expect(requests[0]?.searchParams.get("page")).toBe("2");
    expect(requests[0]?.searchParams.get("language")).toBe("fr-FR");
    expect(movie.$.search({ query: "other" }).queryKey).not.toEqual(
      movie.$.search({ query: "fight & club/é?" }).queryKey,
    );
  } finally {
    movie.dispose();
    client.clear();
  }
});

test("discovery normalizes defaults, shares selected cache data and preserves filter serialization", async () => {
  const requests: URL[] = [];
  const api = MediaApi.create({
    fetch: movieFetch([
      http.get("https://api.themoviedb.org/3/discover/movie", ({ request }) => {
        requests.push(new URL(request.url));
        return HttpResponse.json({
          results: [{ id: 11, title: "Star Wars", genre_ids: [12, 878], vote_average: 8.5 }],
        });
      }),
    ]),
  });
  const movie = Movie.create({ api });
  try {
    const options = movie.$.discover({
      with_genres: "12,878|18",
      with_release_type: "2|3",
      "vote_average.gte": 7.5,
    });
    const raw = await client.query(options);
    const explicit = movie.$.discover({
      with_genres: "12,878|18",
      with_release_type: "2|3",
      "vote_average.gte": 7.5,
      page: 1,
      language: "en-US",
      sort_by: "popularity.desc",
      include_adult: false,
      include_video: false,
      select: Movie.selectors.catalogTitles,
    });
    expect(explicit.queryKey).toEqual(options.queryKey);
    expect(explicit.select?.(raw)).toEqual(["Star Wars"]);
    expect(await client.query(explicit)).toEqual(["Star Wars"]);
    expect(client.getQueryData(options.queryKey)).toEqual(raw);
    expect(raw.results?.[0]?.genre_ids).toEqual([12, 878]);
    expect(raw.page).toBeUndefined();
    expect(requests).toHaveLength(1);
    expect(requests[0]?.searchParams.get("with_genres")).toBe("12,878|18");
    expect(requests[0]?.searchParams.get("with_release_type")).toBe("2|3");
    expect(requests[0]?.searchParams.get("vote_average.gte")).toBe("7.5");
    expect(requests[0]?.searchParams.get("include_adult")).toBe("false");
    expect(requests[0]?.searchParams.get("page")).toBe("1");
  } finally {
    movie.dispose();
    client.clear();
  }
});

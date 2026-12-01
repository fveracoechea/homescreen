import { afterEach, beforeEach, expect, mock, spyOn, test } from "bun:test";
import { http, HttpResponse } from "msw/http";
import { getResponse, type HttpHandler } from "msw";
import { mediaHttp, readRpcSuccess } from "./media-http.test-helper";

Bun.env.TMDB_API_ACCESS_TOKEN = "synthetic-test-token";
delete Bun.env.ZIP_CODE;
const request = mediaHttp();

function post(tag: string, payload: unknown = {}) {
  return request("/media/rpc", {
    method: "POST",
    headers: { "content-type": "application/json", origin: "null" },
    body: JSON.stringify({ _tag: "Request", id: 0, tag, payload, headers: [] }),
  });
}

async function read(tag: string, payload?: unknown) {
  return readRpcSuccess(await post(tag, payload));
}

const handlers: HttpHandler[] = [];
beforeEach(() => {
  spyOn(globalThis, "fetch").mockImplementation(
    Object.assign(
      async (input: string | URL | Request, init?: RequestInit) => {
        const request =
          input instanceof Request ? new Request(input, init) : new Request(String(input), init);
        const response = await getResponse(handlers, request);
        if (!response) throw new Error("Unhandled test request");
        return response;
      },
      { preconnect: globalThis.fetch.preconnect },
    ),
  );
});
afterEach(() => {
  handlers.length = 0;
  mock.restore();
});

test("packaged file-origin apps can read API errors without credentials", async () => {
  const response = await post("Film", { id: "0" });
  expect(response.status).toBe(400);
  expect(response.headers.get("access-control-allow-origin")).toBe("*");
  expect(response.headers.has("access-control-allow-credentials")).toBe(false);
});

test("weather stays off without a server ZIP", async () => {
  expect(await read("Weather")).toEqual({ weather: null });
});

test("invalid app queries fail before any upstream request", async () => {
  for (const [tag, payload] of [
    ["Catalog", { category: "evil" }],
    ["Catalog", { api_key: "secret" }],
    ["Film", { id: "0" }],
    ["Film", { id: "11", region: "XX" }],
    ["Show", { id: 0 }],
    ["Show", { id: 22, region: "XX" }],
    ["Show", { id: 22, api_key: "secret" }],
    ["Discovery", { section: "popular", category: "today" }],
  ] as const) {
    expect((await post(tag, payload)).status).toBe(400);
  }
});

test("catalogs return twenty non-adult films and never reuse server results", async () => {
  let calls = 0;
  handlers.unshift(
    http.get("https://api.themoviedb.org/3/trending/movie/week", () => {
      calls += 1;
      return HttpResponse.json({
        results: [
          { id: 99, title: "Adult", adult: true },
          ...Array.from({ length: 25 }, (_, index) => ({
            id: index + 1,
            title: `Film ${calls}-${index}`,
            poster_path: null,
          })),
        ],
      });
    }),
  );
  expect(await read("Catalog")).toMatchObject({
    source: "live",
    items: [
      { id: 1, title: "Film 1-0", poster: null },
      ...Array.from({ length: 19 }, (_, index) => ({ id: index + 2 })),
    ],
  });
  expect(await read("Catalog")).toHaveProperty("items.0.title", "Film 2-0");
  expect(calls).toBe(2);
});

test("film details combine metadata, cast, official trailers and the selected region", async () => {
  handlers.unshift(
    http.get("https://api.themoviedb.org/3/movie/11/release_dates", () =>
      HttpResponse.json({
        results: [
          { iso_3166_1: "GB", release_dates: [{ certification: "12A" }] },
          {
            iso_3166_1: "US",
            release_dates: [{ certification: "" }, { certification: " PG-13 ", type: 3 }],
          },
        ],
      }),
    ),
    http.get("https://api.themoviedb.org/3/movie/11", () =>
      HttpResponse.json({
        id: 11,
        title: "Film",
        budget: 200000000,
        original_language: "fr",
        vote_average: 8.5,
      }),
    ),
    http.get("https://api.themoviedb.org/3/movie/11/credits", () =>
      HttpResponse.json({
        cast: [{ id: 2, name: "Actor", character: "Role", profile_path: null }],
        crew: [{ job: "Director", name: "Director" }],
      }),
    ),
    http.get("https://api.themoviedb.org/3/movie/11/videos", () =>
      HttpResponse.json({
        results: [
          {
            site: "YouTube",
            type: "Trailer",
            official: true,
            key: "AbCdEfGhI_1",
            name: "Official",
          },
          { site: "YouTube", type: "Trailer", official: true, key: "bad/path", name: "Unsafe" },
          {
            site: "YouTube",
            type: "Trailer",
            official: false,
            key: "AbCdEfGhI_2",
            name: "Unofficial",
          },
        ],
      }),
    ),
    http.get("https://api.themoviedb.org/3/movie/11/watch/providers", () =>
      HttpResponse.json({
        results: {
          GB: {
            link: "https://www.themoviedb.org/movie/11/watch",
            free: [{ provider_id: 8, provider_name: "Free", logo_path: "/logo.png" }],
          },
        },
      }),
    ),
  );
  expect(await read("Film", { id: "11", region: "GB" })).toMatchObject({
    source: "live",
    region: "GB",
    film: {
      id: 11,
      title: "Film",
      budget: 200000000,
      originalLanguage: "fr",
      rating: 8.5,
      certification: "PG-13",
      directors: ["Director"],
      cast: [{ name: "Actor", portrait: null }],
      trailers: [{ key: "AbCdEfGhI_1", name: "Official" }],
    },
    availability: {
      free: [{ id: 8, name: "Free", logo: "https://image.tmdb.org/t/p/w185/logo.png" }],
    },
  });
  expect(await read("Film", { id: "11" })).toMatchObject({
    region: "US",
    availability: null,
  });
});

test("TV details include series credits and ordered season summaries with Specials last", async () => {
  handlers.unshift(
    http.get("https://api.themoviedb.org/3/tv/22/content_ratings", () =>
      HttpResponse.json({
        results: [
          { iso_3166_1: "GB", rating: "15" },
          { iso_3166_1: "US", rating: " TV-14 " },
        ],
      }),
    ),
    http.get("https://api.themoviedb.org/3/tv/22", () =>
      HttpResponse.json({
        id: 22,
        name: "Series",
        number_of_seasons: 2,
        episode_run_time: [45],
        first_air_date: "2022-05-01",
        created_by: [{ name: "Creator" }],
        original_language: "en",
        seasons: [
          { id: 100, season_number: 0, name: "Specials" },
          { id: 102, season_number: 2, name: "Season 2", episode_count: 0 },
          {
            id: 101,
            season_number: 1,
            name: "Season 1",
            air_date: "2022-05-01",
            episode_count: 8,
            overview: "The first season.",
            poster_path: "/season.jpg",
          },
        ],
      }),
    ),
    http.get("https://api.themoviedb.org/3/tv/22/aggregate_credits", () =>
      HttpResponse.json({
        cast: [{ id: 2, name: "Actor", roles: [{ character: "One" }, { character: "Two" }] }],
      }),
    ),
    http.get("https://api.themoviedb.org/3/tv/22/videos", () =>
      HttpResponse.json({
        results: [
          { site: "YouTube", type: "Trailer", official: true, key: "AbCdEfGhI_1" },
          { site: "YouTube", type: "Trailer", official: false, key: "AbCdEfGhI_2" },
        ],
      }),
    ),
    http.get("https://api.themoviedb.org/3/tv/22/watch/providers", () =>
      HttpResponse.json({
        results: {
          GB: {
            link: "https://www.themoviedb.org/tv/22/watch",
            flatrate: [{ provider_id: 8, provider_name: "Stream", logo_path: null }],
            buy: [{ provider_id: 9, provider_name: "Buy", logo_path: null }],
          },
        },
      }),
    ),
  );
  expect(await read("Show", { id: 22, region: "GB" })).toMatchObject({
    source: "live",
    region: "GB",
    show: {
      id: 22,
      title: "Series",
      certification: "TV-14",
      seasons: 2,
      runtimes: [45],
      creators: ["Creator"],
      originalLanguage: "en",
      cast: [{ name: "Actor", character: "One / Two", portrait: null }],
      trailers: [{ key: "AbCdEfGhI_1" }],
      seasonSummaries: [
        {
          id: 101,
          number: 1,
          title: "Season 1",
          airDate: "2022-05-01",
          episodes: 8,
          overview: "The first season.",
          poster: "https://image.tmdb.org/t/p/w500/season.jpg",
        },
        { id: 102, number: 2, episodes: 0 },
        { id: 100, number: 0, episodes: null, airDate: null, poster: null },
      ],
    },
    availability: {
      flatrate: [{ id: 8, name: "Stream", logo: null }],
      buy: [{ id: 9, name: "Buy", logo: null }],
    },
  });
  expect(await read("Show", { id: 22 })).toMatchObject({
    region: "US",
    availability: null,
  });
});

test.each([
  ["before the first episode", null],
  ["with a null production code", { id: 21, production_code: null }],
] as const)("TV details tolerate unknown metadata %s", async (_scenario, lastEpisode) => {
  handlers.unshift(
    http.get("https://api.themoviedb.org/3/tv/22", () =>
      HttpResponse.json({
        id: 22,
        name: "Upcoming",
        first_air_date: null,
        last_air_date: null,
        last_episode_to_air: lastEpisode,
        seasons: [
          { id: 101, season_number: 1, air_date: null, name: "Season 1" },
          { id: 102, name: "Incomplete" },
        ],
      }),
    ),
    http.get("https://api.themoviedb.org/3/tv/22/aggregate_credits", () =>
      HttpResponse.json({ cast: [] }),
    ),
    http.get("https://api.themoviedb.org/3/tv/22/videos", () => HttpResponse.json({ results: [] })),
    http.get("https://api.themoviedb.org/3/tv/22/watch/providers", () =>
      HttpResponse.json({ results: {} }),
    ),
  );
  expect(await read("Show", { id: 22 })).toMatchObject({
    show: {
      firstAirDate: "",
      runtimes: [],
      seasons: null,
      episodes: null,
      seasonSummaries: [{ id: 101, airDate: null, episodes: null }],
    },
  });
});

test.each(["foreign-only", "blank", "missing", "unavailable"])(
  "details omit %s US certifications without losing the rest of the page",
  async (scenario) => {
    handlers.unshift(
      http.get("https://api.themoviedb.org/3/movie/11", () =>
        HttpResponse.json({ id: 11, title: "Film" }),
      ),
      http.get("https://api.themoviedb.org/3/movie/11/credits", () =>
        HttpResponse.json({ cast: [], crew: [] }),
      ),
      http.get("https://api.themoviedb.org/3/movie/11/videos", () =>
        HttpResponse.json({ results: [] }),
      ),
      http.get("https://api.themoviedb.org/3/movie/11/watch/providers", () =>
        HttpResponse.json({ results: {} }),
      ),
      http.get("https://api.themoviedb.org/3/tv/22", () =>
        HttpResponse.json({ id: 22, name: "Show" }),
      ),
      http.get("https://api.themoviedb.org/3/tv/22/aggregate_credits", () =>
        HttpResponse.json({ cast: [] }),
      ),
      http.get("https://api.themoviedb.org/3/tv/22/videos", () =>
        HttpResponse.json({ results: [] }),
      ),
      http.get("https://api.themoviedb.org/3/tv/22/watch/providers", () =>
        HttpResponse.json({ results: {} }),
      ),
      http.get("https://api.themoviedb.org/3/movie/11/release_dates", () =>
        scenario === "unavailable"
          ? new HttpResponse(null, { status: 503 })
          : HttpResponse.json({
              results:
                scenario === "missing"
                  ? []
                  : [
                      {
                        iso_3166_1: scenario === "foreign-only" ? "GB" : "US",
                        release_dates: [{ certification: scenario === "blank" ? "  " : "12A" }],
                      },
                    ],
            }),
      ),
      http.get("https://api.themoviedb.org/3/tv/22/content_ratings", () =>
        scenario === "unavailable"
          ? new HttpResponse(null, { status: 503 })
          : HttpResponse.json({
              results:
                scenario === "missing"
                  ? []
                  : [
                      {
                        iso_3166_1: scenario === "foreign-only" ? "GB" : "US",
                        rating: scenario === "blank" ? "  " : "15",
                      },
                    ],
            }),
      ),
    );
    expect(await read("Film", { id: "11" })).toHaveProperty("film.certification", null);
    expect(await read("Show", { id: 22 })).toHaveProperty("show.certification", null);
  },
);

test.each(["upstream", "adult", "wrong-id", "incomplete"])(
  "TV %s failures do not expose upstream data",
  async (failure) => {
    handlers.unshift(
      http.get("https://api.themoviedb.org/3/tv/22", () =>
        failure === "upstream"
          ? new HttpResponse("private-token", { status: 401 })
          : HttpResponse.json({
              id: failure === "wrong-id" ? 23 : 22,
              name: "Series",
              adult: failure === "adult",
            }),
      ),
      http.get("https://api.themoviedb.org/3/tv/22/aggregate_credits", () =>
        HttpResponse.json(failure === "incomplete" ? {} : { cast: [] }),
      ),
      http.get("https://api.themoviedb.org/3/tv/22/videos", () =>
        HttpResponse.json({ results: [] }),
      ),
      http.get("https://api.themoviedb.org/3/tv/22/watch/providers", () =>
        HttpResponse.json({ results: {} }),
      ),
    );
    const response = await post("Show", { id: 22 });
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual(unavailable);
  },
);

test("discovery excludes people and adult media and selects monetization by region", async () => {
  handlers.unshift(
    http.get("https://api.themoviedb.org/3/trending/all/day", () =>
      HttpResponse.json({
        results: [
          { id: 1, title: "Film", media_type: "movie" },
          { id: 2, name: "Series", media_type: "tv", first_air_date: "2026-01-01" },
          { id: 3, name: "Person", media_type: "person" },
          { id: 4, title: "Adult", media_type: "movie", adult: true },
        ],
      }),
    ),
    http.get("https://api.themoviedb.org/3/discover/movie", ({ request }) => {
      const query = new URL(request.url).searchParams;
      expect(query.get("with_watch_monetization_types")).toBe("flatrate");
      expect(query.get("watch_region")).toBe("GB");
      return HttpResponse.json({ results: [{ id: 5, title: "Streaming" }] });
    }),
  );
  expect(await read("TrendingToday")).toMatchObject({
    items: [
      { title: "Film", kind: "movie" },
      { title: "Series", kind: "tv", year: "2026" },
    ],
  });
  expect(
    await read("Discovery", { section: "popular", category: "streaming", region: "GB" }),
  ).toMatchObject({ items: [{ title: "Streaming" }] });
});

test("upstream failures expose only the app error and allow a later successful read", async () => {
  handlers.unshift(
    http.get(
      "https://api.themoviedb.org/3/movie/popular",
      () => new HttpResponse("private-upstream-secret", { status: 401 }),
    ),
  );
  const failed = await post("Catalog", { category: "popular" });
  expect(failed.status).toBe(200);
  expect(await failed.json()).toEqual(unavailable);
  handlers.unshift(
    http.get("https://api.themoviedb.org/3/movie/popular", () =>
      HttpResponse.json({ results: [{ id: 11, title: "Recovered" }] }),
    ),
  );
  expect(await read("Catalog", { category: "popular" })).toMatchObject({
    items: [{ title: "Recovered" }],
  });
});

const unavailable = [
  {
    _tag: "Exit",
    requestId: 0,
    exit: { _tag: "Failure", cause: [{ _tag: "Fail", error: { _tag: "MediaUnavailable" } }] },
  },
];

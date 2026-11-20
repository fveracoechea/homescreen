import { expect, test } from "bun:test";
import { MediaCatalog } from "./main";

test("homepage feeds select public endpoints, separate cached categories and bound trailer fan-out", async () => {
  const requests: URL[] = [];
  let active = 0;
  let peak = 0;
  const upstream = Bun.serve({
    hostname: "127.0.0.1",
    port: 0,
    async fetch(request) {
      const url = new URL(request.url);
      requests.push(url);
      if (url.pathname.endsWith("/videos")) {
        active += 1;
        peak = Math.max(peak, active);
        await Bun.sleep(2);
        active -= 1;
        return Response.json({
          results: [
            {
              site: "YouTube",
              type: "Trailer",
              official: true,
              key: "AbCdEfGhI_1",
              name: "Old",
              published_at: "2025-01-01",
            },
            {
              site: "YouTube",
              type: "Trailer",
              official: true,
              key: "AbCdEfGhI_2",
              name: "New",
              published_at: "2026-01-01",
            },
            {
              site: "YouTube",
              type: "Trailer",
              official: false,
              key: "AbCdEfGhI_3",
              name: "Unofficial",
              published_at: "2027-01-01",
            },
            {
              site: "YouTube",
              type: "Trailer",
              official: true,
              key: "bad/path",
              name: "Unsafe",
              published_at: "2028-01-01",
            },
          ],
        });
      }
      if (url.pathname.includes("/trending/all/"))
        return Response.json({
          results: [
            { id: 1, title: "Film", media_type: "movie", backdrop_path: null },
            { id: 2, name: "Series", media_type: "tv", first_air_date: "2026-01-01" },
            { id: 3, name: "Person", media_type: "person" },
            { id: 4, title: "Adult", media_type: "movie", adult: true },
          ],
        });
      if (url.pathname.includes("/tv/on_the_air"))
        return Response.json({
          results: [{ id: 2, name: "Series", first_air_date: "2026-01-01", vote_average: 8.4 }],
        });
      return Response.json({
        results: Array.from({ length: 7 }, (_, index) => ({
          id: index + 1,
          title: `Film ${index}`,
        })),
      });
    },
  });
  try {
    const media = MediaCatalog.create({ origin: upstream.url.origin, token: "synthetic-token" });
    const signal = new AbortController().signal;
    const today = await media.discovery({ section: "trending", category: "today", signal });
    expect(today.items.map((item) => [item.title, item.kind, item.year])).toEqual([
      ["Film", "movie", ""],
      ["Series", "tv", "2026"],
    ]);
    await media.discovery({ section: "trending", category: "today", signal });
    expect(requests).toHaveLength(1);
    await media.discovery({ section: "trending", category: "week", signal });
    expect(requests.at(-1)?.pathname).toBe("/3/trending/all/week");
    await media.discovery({ section: "popular", category: "streaming", region: "GB", signal });
    expect(requests.at(-1)?.pathname).toBe("/3/discover/movie");
    expect(requests.at(-1)?.searchParams.get("with_watch_monetization_types")).toBe("flatrate");
    expect(requests.at(-1)?.searchParams.get("watch_region")).toBe("GB");
    await media.discovery({ section: "popular", category: "rent", signal });
    expect(requests.at(-1)?.searchParams.get("with_watch_monetization_types")).toBe("rent");
    await media.discovery({ section: "popular", category: "theaters", signal });
    expect(requests.at(-1)?.pathname).toBe("/3/movie/now_playing");
    expect(requests.at(-1)?.searchParams.get("region")).toBe("US");
    const trailers = await media.discovery({ section: "trailers", category: "popular", signal });
    expect(trailers.items).toHaveLength(7);
    expect(trailers.items.every((item) => item.trailer?.name === "New")).toBe(true);
    expect(peak).toBe(4);
    const before = requests.length;
    trailers.items.splice(0);
    expect(
      (await media.discovery({ section: "trailers", category: "popular", signal })).items,
    ).toHaveLength(7);
    expect(requests).toHaveLength(before);
    const shows = await media.discovery({ section: "trailers", category: "tv", signal });
    expect(shows.items[0]).toMatchObject({ kind: "tv", title: "Series" });
    expect(requests.at(-1)?.pathname).toBe("/3/tv/2/videos");
    expect(requests).toHaveLength(before + 2);
    expect(
      await media
        .discovery({ section: "popular", category: "tv", signal: AbortSignal.abort() })
        .catch((error: unknown) => error),
    ).toBeInstanceOf(Error);
    expect(requests).toHaveLength(before + 2);
  } finally {
    await upstream.stop(true);
  }
});

test("live movie reads use only approved GET operations, normalize nulls, and cache per instance", async () => {
  const requests: { path: string; token: string | null; method: string }[] = [];
  const upstream = Bun.serve({
    hostname: "127.0.0.1",
    port: 0,
    fetch(request) {
      const url = new URL(request.url);
      requests.push({
        path: url.pathname + url.search,
        token: request.headers.get("authorization"),
        method: request.method,
      });
      if (url.pathname.endsWith("/credits"))
        return Response.json({
          id: 11,
          cast: [{ id: 2, name: "Actor", profile_path: null, character: "Role" }],
          crew: [{ job: "Director", name: "Director" }],
        });
      if (url.pathname.endsWith("/videos"))
        return Response.json({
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
        });
      if (url.pathname.endsWith("/providers"))
        return Response.json({
          id: 11,
          results: {
            US: {
              link: "https://www.themoviedb.org/movie/11/watch?locale=US",
              free: [{ provider_id: 8, provider_name: "Free", logo_path: "/logo.png" }],
            },
            GB: { link: "https://www.themoviedb.org/movie/11/watch?locale=GB" },
          },
        });
      const movie = {
        id: 11,
        title: "A real wire film",
        backdrop_path: null,
        poster_path: "/poster.jpg",
        belongs_to_collection: null,
        budget: 200000000,
        original_language: "fr",
      };
      if (url.pathname === "/3/movie/11") return Response.json(movie);
      return Response.json({ results: [movie, { ...movie, id: 12, adult: true }] });
    },
  });
  try {
    const media = MediaCatalog.create({
      origin: upstream.url.origin,
      token: "synthetic-tmdb-token",
    });
    const signal = new AbortController().signal;
    const trending = await media.catalog({ category: "trending", signal });
    expect(trending.items).toHaveLength(1);
    expect(trending.items[0]).toMatchObject({
      id: 11,
      artwork: null,
      poster: "https://image.tmdb.org/t/p/w500/poster.jpg",
    });
    trending.items.splice(0);
    expect((await media.catalog({ category: "trending", signal })).items).toHaveLength(1);
    expect(requests).toHaveLength(1);
    const details = await media.film({ id: "11", region: "US", signal });
    expect(details.film.cast[0]?.portrait).toBeNull();
    expect(details.film.directors).toEqual(["Director"]);
    expect(details.film.budget).toBe(200000000);
    expect(details.film.originalLanguage).toBe("fr");
    expect(details.film.trailers).toEqual([{ key: "AbCdEfGhI_1", name: "Official" }]);
    expect(details.availability?.free).toEqual([
      { id: 8, name: "Free", logo: "https://image.tmdb.org/t/p/w185/logo.png" },
    ]);
    expect((await media.film({ id: "11", region: "GB", signal })).availability?.free).toEqual([]);
    expect(
      requests.every(
        (request) => request.method === "GET" && request.token === "Bearer synthetic-tmdb-token",
      ),
    ).toBe(true);
    expect(requests[0]?.path).toContain("/3/trending/movie/week?language=en-US");
    const before = requests.length;
    await MediaCatalog.create({ origin: upstream.url.origin, token: "another-token" }).catalog({
      category: "popular",
      signal,
    });
    expect(requests).toHaveLength(before + 1);
    expect(requests.at(-1)?.token).toBe("Bearer another-token");
    expect(JSON.stringify(details)).not.toContain("synthetic-tmdb-token");
  } finally {
    await upstream.stop(true);
  }
});

test("malformed, redirected, credential-bearing and cancelled movie reads fail without caching", async () => {
  let calls = 0;
  const upstream = Bun.serve({
    hostname: "127.0.0.1",
    port: 0,
    fetch() {
      calls += 1;
      return Response.json({ results: [{ id: 11, title: "secret-canary" }] });
    },
  });
  try {
    const media = MediaCatalog.create({ origin: upstream.url.origin, token: "secret-canary" });
    expect(
      await media
        .catalog({ category: "trending", signal: new AbortController().signal })
        .catch((error: unknown) => error),
    ).toBeInstanceOf(Error);
    expect(
      await media
        .catalog({ category: "trending", signal: new AbortController().signal })
        .catch((error: unknown) => error),
    ).toBeInstanceOf(Error);
    expect(calls).toBe(2);
    expect(
      await media
        .catalog({ category: "trending", signal: AbortSignal.abort() })
        .catch((error: unknown) => error),
    ).toBeInstanceOf(Error);
    expect(calls).toBe(2);
    expect(() => MediaCatalog.create({ token: "token", origin: "https://evil.example" })).toThrow(
      "Invalid media origin",
    );
    expect(() => media.film({ id: "../secret", signal: new AbortController().signal })).toThrow();
    expect(calls).toBe(2);
  } finally {
    await upstream.stop(true);
  }
});

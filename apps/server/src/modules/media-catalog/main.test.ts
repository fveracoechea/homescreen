import { afterEach, beforeEach, expect, mock, spyOn, test } from "bun:test";
import { MediaCatalog } from "./main";

const realFetch = globalThis.fetch;
beforeEach(() => {
  spyOn(globalThis, "fetch").mockImplementation(
    Object.assign(
      (input: string | URL | Request, init?: RequestInit) => {
        const url = new URL(input instanceof Request ? input.url : String(input));
        if (url.hostname !== "127.0.0.1") throw new Error("Unexpected external fixture request");
        return realFetch(input, init);
      },
      { preconnect: realFetch.preconnect },
    ),
  );
});
afterEach(() => mock.restore());

test("runtime settings reuse cached catalog reads without crossing credentials", async () => {
  const tokens: (string | null)[] = [];
  const upstream = Bun.serve({
    hostname: "127.0.0.1",
    port: 0,
    fetch(request) {
      const token = request.headers.get("authorization");
      tokens.push(token);
      return Response.json({
        results: [
          { id: 11, title: token === "Bearer first-token" ? "First catalog" : "Second catalog" },
        ],
      });
    },
  });
  try {
    const settings = Object.freeze({ origin: upstream.url.origin, token: "first-token" });
    const signal = new AbortController().signal;
    await Promise.resolve(
      expect(
        MediaCatalog.catalog({ settings, category: "trending", signal }),
      ).resolves.toMatchObject({
        source: "live",
        items: [{ id: 11, title: "First catalog" }],
      }),
    );
    await Promise.resolve(
      expect(
        MediaCatalog.catalog({ settings, category: "trending", signal }),
      ).resolves.toMatchObject({
        source: "live",
        items: [{ id: 11, title: "First catalog" }],
      }),
    );
    expect(tokens).toEqual(["Bearer first-token"]);
    await Promise.resolve(
      expect(
        MediaCatalog.catalog({
          settings: Object.freeze({ origin: upstream.url.origin, token: "second-token" }),
          category: "trending",
          signal,
        }),
      ).resolves.toMatchObject({ source: "live", items: [{ id: 11, title: "Second catalog" }] }),
    );
    expect(tokens).toEqual(["Bearer first-token", "Bearer second-token"]);
  } finally {
    await upstream.stop(true);
  }
});

test.each(["trending", "popular"] as const)(
  "%s catalogs return the first twenty non-adult films from larger upstream pages",
  async (category) => {
    const upstream = Bun.serve({
      hostname: "127.0.0.1",
      port: 0,
      fetch() {
        return Response.json({
          results: [
            { id: 99, title: "Excluded adult film", adult: true },
            ...Array.from({ length: 25 }, (_, index) => ({
              id: index + 1,
              title: `Film ${index + 1}`,
            })),
          ],
        });
      },
    });
    try {
      await Promise.resolve(
        expect(
          MediaCatalog.catalog({
            settings: Object.freeze({
              origin: upstream.url.origin,
              token: "bounded-catalog-token",
            }),
            category,
            signal: new AbortController().signal,
          }),
        ).resolves.toMatchObject({
          source: "live",
          items: [
            { id: 1 },
            { id: 2 },
            { id: 3 },
            { id: 4 },
            { id: 5 },
            { id: 6 },
            { id: 7 },
            { id: 8 },
            { id: 9 },
            { id: 10 },
            { id: 11 },
            { id: 12 },
            { id: 13 },
            { id: 14 },
            { id: 15 },
            { id: 16 },
            { id: 17 },
            { id: 18 },
            { id: 19 },
            { id: 20 },
          ],
        }),
      );
    } finally {
      await upstream.stop(true);
    }
  },
);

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
    const settings = Object.freeze({ origin: upstream.url.origin, token: "synthetic-token" });
    const signal = new AbortController().signal;
    const today = MediaCatalog.discovery({
      settings,
      section: "trending",
      category: "today",
      signal,
    });
    await Promise.resolve(
      expect(today).resolves.toMatchObject({
        source: "live",
        items: [
          { title: "Film", kind: "movie", year: "" },
          { title: "Series", kind: "tv", year: "2026" },
        ],
      }),
    );
    await MediaCatalog.discovery({ settings, section: "trending", category: "today", signal });
    expect(requests).toHaveLength(1);
    await MediaCatalog.discovery({ settings, section: "trending", category: "week", signal });
    expect(requests.at(-1)?.pathname).toBe("/3/trending/all/week");
    await MediaCatalog.discovery({
      settings,
      section: "popular",
      category: "streaming",
      region: "GB",
      signal,
    });
    expect(requests.at(-1)?.pathname).toBe("/3/discover/movie");
    expect(requests.at(-1)?.searchParams.get("with_watch_monetization_types")).toBe("flatrate");
    expect(requests.at(-1)?.searchParams.get("watch_region")).toBe("GB");
    const beforeRegion = requests.length;
    await MediaCatalog.discovery({
      settings,
      section: "popular",
      category: "streaming",
      region: "US",
      signal,
    });
    expect(requests).toHaveLength(beforeRegion + 1);
    expect(requests.at(-1)?.searchParams.get("watch_region")).toBe("US");
    await MediaCatalog.discovery({
      settings,
      section: "popular",
      category: "streaming",
      region: "US",
      signal,
    });
    expect(requests).toHaveLength(beforeRegion + 1);
    await MediaCatalog.discovery({ settings, section: "popular", category: "rent", signal });
    expect(requests.at(-1)?.searchParams.get("with_watch_monetization_types")).toBe("rent");
    await MediaCatalog.discovery({ settings, section: "popular", category: "theaters", signal });
    expect(requests.at(-1)?.pathname).toBe("/3/movie/now_playing");
    expect(requests.at(-1)?.searchParams.get("region")).toBe("US");
    const trailers = await MediaCatalog.discovery({
      settings,
      section: "trailers",
      category: "popular",
      signal,
    });
    expect(trailers.items).toHaveLength(7);
    expect(trailers.items.every((item) => item.trailer?.name === "New")).toBe(true);
    expect(peak).toBe(4);
    const before = requests.length;
    trailers.items.splice(0);
    expect(
      (await MediaCatalog.discovery({ settings, section: "trailers", category: "popular", signal }))
        .items,
    ).toHaveLength(7);
    expect(requests).toHaveLength(before);
    const shows = await MediaCatalog.discovery({
      settings,
      section: "trailers",
      category: "tv",
      signal,
    });
    expect(shows.items[0]).toMatchObject({ kind: "tv", title: "Series" });
    expect(requests.at(-1)?.pathname).toBe("/3/tv/2/videos");
    expect(requests).toHaveLength(before + 2);
    expect(
      await MediaCatalog.discovery({
        settings,
        section: "trending",
        category: "today",
        signal: AbortSignal.abort(),
      }).catch((error: unknown) => error),
    ).toBeInstanceOf(Error);
    expect(requests).toHaveLength(before + 2);
    expect(
      await MediaCatalog.discovery({
        settings,
        section: "popular",
        category: "tv",
        signal: AbortSignal.abort(),
      }).catch((error: unknown) => error),
    ).toBeInstanceOf(Error);
    expect(requests).toHaveLength(before + 2);
  } finally {
    await upstream.stop(true);
  }
});

test("live movie reads use only approved GET operations, normalize nulls, and cache per runtime settings", async () => {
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
    const settings = Object.freeze({
      origin: upstream.url.origin,
      token: "synthetic-tmdb-token",
    });
    const signal = new AbortController().signal;
    const trending = await MediaCatalog.catalog({ settings, category: "trending", signal });
    expect(trending.items).toHaveLength(1);
    expect(trending.items[0]).toMatchObject({
      id: 11,
      artwork: null,
      poster: "https://image.tmdb.org/t/p/w500/poster.jpg",
    });
    trending.items.splice(0);
    expect(
      (await MediaCatalog.catalog({ settings, category: "trending", signal })).items,
    ).toHaveLength(1);
    expect(requests).toHaveLength(1);
    await Promise.resolve(
      expect(
        MediaCatalog.catalog({ settings, category: "popular", signal }),
      ).resolves.toMatchObject({
        source: "live",
        items: [{ id: 11, title: "A real wire film" }],
      }),
    );
    expect(requests).toHaveLength(2);
    expect(requests.at(-1)?.path).toBe("/3/movie/popular?language=en-US&page=1");
    const film = MediaCatalog.film({ settings, id: "11", region: "US", signal });
    await Promise.resolve(
      expect(film).resolves.toMatchObject({
        source: "live",
        film: { id: 11, title: "A real wire film" },
        region: "US",
      }),
    );
    const details = await film;
    expect(details.film.cast[0]?.portrait).toBeNull();
    expect(details.film.directors).toEqual(["Director"]);
    expect(details.film.budget).toBe(200000000);
    expect(details.film.originalLanguage).toBe("fr");
    expect(details.film.trailers).toEqual([{ key: "AbCdEfGhI_1", name: "Official" }]);
    expect(details.availability?.free).toEqual([
      { id: 8, name: "Free", logo: "https://image.tmdb.org/t/p/w185/logo.png" },
    ]);
    details.film.directors.splice(0);
    expect((await MediaCatalog.film({ settings, id: "11", signal })).film.directors).toEqual([
      "Director",
    ]);
    expect(requests).toHaveLength(6);
    expect(
      (await MediaCatalog.film({ settings, id: "11", region: "GB", signal })).availability?.free,
    ).toEqual([]);
    expect(
      requests.every(
        (request) => request.method === "GET" && request.token === "Bearer synthetic-tmdb-token",
      ),
    ).toBe(true);
    expect(requests[0]?.path).toContain("/3/trending/movie/week?language=en-US");
    const before = requests.length;
    await MediaCatalog.catalog({
      settings: Object.freeze({ origin: upstream.url.origin, token: "another-token" }),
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

test("credential-bearing and cancelled movie reads fail without caching or disclosing secrets", async () => {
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
    const settings = Object.freeze({ origin: upstream.url.origin, token: "secret-canary" });
    expect(
      await MediaCatalog.catalog({
        settings,
        category: "trending",
        signal: new AbortController().signal,
      }).catch((error: unknown) => error),
    ).toBeInstanceOf(Error);
    expect(
      await MediaCatalog.catalog({
        settings,
        category: "trending",
        signal: new AbortController().signal,
      }).catch((error: unknown) => error),
    ).toBeInstanceOf(Error);
    expect(calls).toBe(2);
    expect(
      await MediaCatalog.catalog({
        settings,
        category: "trending",
        signal: AbortSignal.abort(),
      }).catch((error: unknown) => error),
    ).toBeInstanceOf(Error);
    expect(calls).toBe(2);
    expect(
      await MediaCatalog.catalog({
        settings: { token: "token", origin: "https://evil.example" },
        category: "trending",
        signal: new AbortController().signal,
      }).catch((error: unknown) => error),
    ).toMatchObject({ message: "Invalid media origin" });
    expect(() =>
      MediaCatalog.film({ settings, id: "../secret", signal: new AbortController().signal }),
    ).toThrow();
    expect(calls).toBe(2);
  } finally {
    await upstream.stop(true);
  }
});

test("media cache entries expire after two minutes and evict the oldest of 64 reads", async () => {
  let calls = 0;
  const clock = spyOn(Date, "now").mockReturnValue(1000);
  const upstream = Bun.serve({
    hostname: "127.0.0.1",
    port: 0,
    fetch(request) {
      calls += 1;
      const path = new URL(request.url).pathname;
      if (path.endsWith("/credits")) return Response.json({ cast: [], crew: [] });
      if (path.endsWith("/videos")) return Response.json({ results: [] });
      if (path.endsWith("/providers")) return Response.json({ results: {} });
      if (path === "/3/movie/popular" || path === "/3/trending/movie/week")
        return Response.json({ results: [{ id: 11, title: `Catalog ${calls}` }] });
      return Response.json({ id: Number(path.split("/").at(-1)), title: "A film" });
    },
  });
  try {
    const settings = Object.freeze({ origin: upstream.url.origin, token: "cache-test-token" });
    const signal = new AbortController().signal;
    expect(
      (await MediaCatalog.catalog({ settings, category: "trending", signal })).items[0]?.title,
    ).toBe("Catalog 1");
    clock.mockReturnValue(120999);
    expect(
      (await MediaCatalog.catalog({ settings, category: "trending", signal })).items[0]?.title,
    ).toBe("Catalog 1");
    expect(calls).toBe(1);
    clock.mockReturnValue(121000);
    expect(
      (await MediaCatalog.catalog({ settings, category: "trending", signal })).items[0]?.title,
    ).toBe("Catalog 2");
    expect(calls).toBe(2);
    for (let id = 1; id <= 63; id += 1)
      await MediaCatalog.film({ settings, id: String(id), signal });
    expect(calls).toBe(254);
    expect(
      (await MediaCatalog.catalog({ settings, category: "trending", signal })).items[0]?.title,
    ).toBe("Catalog 2");
    expect(calls).toBe(254);
    await MediaCatalog.catalog({ settings, category: "popular", signal });
    expect(calls).toBe(255);
    expect(
      (await MediaCatalog.catalog({ settings, category: "trending", signal })).items[0]?.title,
    ).toBe("Catalog 256");
    expect(calls).toBe(256);
  } finally {
    clock.mockRestore();
    await upstream.stop(true);
  }
});

test("malformed, redirected and oversized media responses fail closed without success caching or retries", async () => {
  let calls = 0;
  let reply = () => Response.json({ results: [{ id: "invalid", title: "Malformed" }] });
  const upstream = Bun.serve({
    hostname: "127.0.0.1",
    port: 0,
    fetch() {
      calls += 1;
      return reply();
    },
  });
  try {
    const settings = Object.freeze({ origin: upstream.url.origin, token: "failure-test-token" });
    const signal = new AbortController().signal;
    for (const response of [
      () => Response.json({ results: [{ id: "invalid", title: "Malformed" }] }),
      () => Response.redirect(new URL("redirected", upstream.url).href),
      () => new Response("x".repeat(1048577)),
    ]) {
      reply = response;
      const before = calls;
      expect(
        await MediaCatalog.catalog({ settings, category: "trending", signal }).catch(
          (error: unknown) => error,
        ),
      ).toBeInstanceOf(Error);
      expect(
        await MediaCatalog.catalog({ settings, category: "trending", signal }).catch(
          (error: unknown) => error,
        ),
      ).toBeInstanceOf(Error);
      expect(calls).toBe(before + 2);
    }
  } finally {
    await upstream.stop(true);
  }
});

test("cancellation during an upstream read rejects it without filling the runtime cache", async () => {
  const requested = Promise.withResolvers<void>();
  const release = Promise.withResolvers<void>();
  let calls = 0;
  const upstream = Bun.serve({
    hostname: "127.0.0.1",
    port: 0,
    async fetch() {
      calls += 1;
      requested.resolve();
      await release.promise;
      return Response.json({ results: [{ id: 11, title: "Uncancelled film" }] });
    },
  });
  try {
    const settings = Object.freeze({ origin: upstream.url.origin, token: "cancel-test-token" });
    const controller = new AbortController();
    const read = MediaCatalog.catalog({
      settings,
      category: "trending",
      signal: controller.signal,
    });
    await requested.promise;
    controller.abort();
    expect(await read.catch((error: unknown) => error)).toBeInstanceOf(Error);
    release.resolve();
    expect(
      (
        await MediaCatalog.catalog({
          settings,
          category: "trending",
          signal: new AbortController().signal,
        })
      ).items[0]?.title,
    ).toBe("Uncancelled film");
    expect(calls).toBe(2);
  } finally {
    release.resolve();
    await upstream.stop(true);
  }
});

test("discovery cancellation closes its upstream request and does not cache the interrupted feed", async () => {
  const requested = Promise.withResolvers<void>();
  const cancelled = Promise.withResolvers<string>();
  const release = Promise.withResolvers<void>();
  let calls = 0;
  const upstream = Bun.serve({
    hostname: "127.0.0.1",
    port: 0,
    async fetch(incoming) {
      calls += 1;
      incoming.signal.addEventListener("abort", () => cancelled.resolve("cancelled"), {
        once: true,
      });
      requested.resolve();
      await release.promise;
      return Response.json({
        results: [{ id: 11, title: "Uninterrupted feed", media_type: "movie" }],
      });
    },
  });
  try {
    const settings = Object.freeze({
      origin: upstream.url.origin,
      token: "discovery-cancel-token",
    });
    const controller = new AbortController();
    const read = MediaCatalog.discovery({
      settings,
      section: "trending",
      category: "today",
      signal: controller.signal,
    });
    const result = read.catch((error: unknown) => error);
    await requested.promise;
    controller.abort();
    try {
      expect(await Promise.race([cancelled.promise, Bun.sleep(200).then(() => "still open")])).toBe(
        "cancelled",
      );
    } finally {
      release.resolve();
      expect(await result).toBeInstanceOf(Error);
    }
    await Promise.resolve(
      expect(
        MediaCatalog.discovery({
          settings,
          section: "trending",
          category: "today",
          signal: new AbortController().signal,
        }),
      ).resolves.toMatchObject({
        source: "live",
        items: [{ id: 11, title: "Uninterrupted feed" }],
      }),
    );
    expect(calls).toBe(2);
  } finally {
    release.resolve();
    await upstream.stop(true);
  }
});

test("the default media origin uses server authorization and validates its public response", async () => {
  const requests: Request[] = [];
  spyOn(globalThis, "fetch").mockImplementation(
    Object.assign(
      (input: string | URL | Request, init?: RequestInit) => {
        const request =
          input instanceof Request ? new Request(input, init) : new Request(String(input), init);
        requests.push(request);
        return Promise.resolve(Response.json({ results: [{ id: 11, title: "Public catalog" }] }));
      },
      { preconnect: realFetch.preconnect },
    ),
  );
  await Promise.resolve(
    expect(
      MediaCatalog.catalog({
        settings: Object.freeze({ token: "default-origin-token" }),
        category: "trending",
        signal: new AbortController().signal,
      }),
    ).resolves.toMatchObject({ source: "live", items: [{ id: 11, title: "Public catalog" }] }),
  );
  expect(requests).toHaveLength(1);
  expect(requests[0]?.url).toBe("https://api.themoviedb.org/3/trending/movie/week?language=en-US");
  expect(requests[0]?.headers.get("authorization")).toBe("Bearer default-origin-token");
});

test("invalid film identity, adult titles and incomplete fan-out never fill the media cache", async () => {
  let failure = "";
  let calls = 0;
  const upstream = Bun.serve({
    hostname: "127.0.0.1",
    port: 0,
    fetch(request) {
      calls += 1;
      const path = new URL(request.url).pathname;
      if (path.endsWith("/credits"))
        return Response.json({
          cast: failure === "cast" ? undefined : [],
          crew: failure === "crew" ? undefined : [],
        });
      if (path.endsWith("/videos"))
        return Response.json({ results: failure === "videos" ? undefined : [] });
      if (path.endsWith("/providers"))
        return Response.json({ results: failure === "providers" ? undefined : {} });
      return Response.json({
        id: failure === "identity" ? 12 : 11,
        title: "A film",
        adult: failure === "adult",
      });
    },
  });
  try {
    const settings = Object.freeze({ origin: upstream.url.origin, token: "film-test-token" });
    const signal = new AbortController().signal;
    for (const invalid of ["identity", "adult", "cast", "crew", "videos", "providers"]) {
      failure = invalid;
      expect(
        await MediaCatalog.film({ settings, id: "11", signal }).catch((error: unknown) => error),
      ).toBeInstanceOf(Error);
    }
    failure = "";
    expect((await MediaCatalog.film({ settings, id: "11", signal })).film.title).toBe("A film");
    expect(calls).toBe(28);
  } finally {
    await upstream.stop(true);
  }
});

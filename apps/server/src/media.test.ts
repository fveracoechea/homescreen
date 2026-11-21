import { expect, test } from "bun:test";
import { mediaApp } from "./media";

test("the actual movie route tree validates query and IDs before upstream work and sanitizes failures", async () => {
  let calls = 0;
  const upstream = Bun.serve({
    hostname: "127.0.0.1",
    port: 0,
    fetch() {
      calls += 1;
      return new Response("private-upstream-secret", { status: 401 });
    },
  });
  try {
    const bindings = {
      media: Object.freeze({ token: "synthetic-token", origin: upstream.url.origin }),
    };
    for (const path of [
      "/media/catalog?category=evil",
      "/media/catalog?api_key=secret",
      "/media/movies/0",
      "/media/movies/11?region=XX",
      "/media/discovery?section=popular&category=today",
      "/media/discovery?section=trending&category=today&api_key=secret",
      "/media/discovery?section=popular&category=rent&region=XX",
    ])
      expect((await mediaApp.request(path, {}, bindings)).status).toBe(400);
    expect(calls).toBe(0);
    expect((await mediaApp.request("/media/catalog", { method: "POST" }, bindings)).status).toBe(
      404,
    );
    const failed = await mediaApp.request("/media/catalog?category=trending", {}, bindings);
    expect(failed.status).toBe(503);
    expect(await failed.json()).toEqual({ error: "Movie data is unavailable" });
    expect(calls).toBe(1);
  } finally {
    await upstream.stop(true);
  }
});

test("movie routes forward validated reads and reuse the runtime's category and region caches", async () => {
  const paths: string[] = [];
  const upstream = Bun.serve({
    hostname: "127.0.0.1",
    port: 0,
    fetch(request) {
      const path = new URL(request.url).pathname;
      paths.push(path);
      if (path.endsWith("/credits")) return Response.json({ cast: [], crew: [] });
      if (path.endsWith("/videos")) return Response.json({ results: [] });
      if (path.endsWith("/providers"))
        return Response.json({
          results: {
            GB: { link: "https://www.themoviedb.org/movie/11/watch" },
          },
        });
      const film = { id: 11, title: path, media_type: "movie" };
      return Response.json(path === "/3/movie/11" ? film : { results: [film] });
    },
  });
  try {
    const bindings = {
      media: Object.freeze({ token: "route-test-token", origin: upstream.url.origin }),
    };
    for (const [path, title] of [
      ["/media/catalog", "/3/trending/movie/week"],
      ["/media/catalog?category=popular", "/3/movie/popular"],
      ["/media/discovery?section=trending&category=week", "/3/trending/all/week"],
    ] as const) {
      const response = await mediaApp.request(path, {}, bindings);
      expect(response.status).toBe(200);
      expect(await response.json()).toMatchObject({ source: "live", items: [{ title }] });
      const before = paths.length;
      expect((await mediaApp.request(path, {}, bindings)).status).toBe(200);
      expect(paths).toHaveLength(before);
    }
    const response = await mediaApp.request("/media/movies/11?region=GB", {}, bindings);
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({
      source: "live",
      film: { id: 11, title: "/3/movie/11" },
      region: "GB",
      availability: { link: "https://www.themoviedb.org/movie/11/watch" },
    });
    expect(paths).toHaveLength(7);
    const cached = await mediaApp.request("/media/movies/11?region=GB", {}, bindings);
    expect(cached.status).toBe(200);
    expect(paths).toHaveLength(7);
    const domestic = await mediaApp.request("/media/movies/11", {}, bindings);
    expect(await domestic.json()).toMatchObject({ region: "US", availability: null });
    expect(paths).toHaveLength(11);
  } finally {
    await upstream.stop(true);
  }
});

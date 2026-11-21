import { expect, spyOn, test } from "bun:test";
import { mediaApp } from "./media";

test("the actual movie route tree validates query and IDs before upstream work and sanitizes failures", async () => {
  let calls = 0;
  const messages: string[] = [];
  const logger = spyOn(console, "log").mockImplementation((message) =>
    messages.push(String(message)),
  );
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
    for (const [path, error] of [
      ["/media/catalog?category=evil", "Invalid catalog query"],
      ["/media/catalog?api_key=query-secret-canary", "Invalid catalog query"],
      ["/media/movies/0", "Invalid film"],
      ["/media/movies/11?region=XX", "Invalid region"],
      ["/media/movies/11?api_key=query-secret-canary", "Invalid region"],
      ["/media/discovery?section=popular&category=today", "Invalid discovery query"],
      [
        "/media/discovery?section=trending&category=today&api_key=query-secret-canary",
        "Invalid discovery query",
      ],
      ["/media/discovery?section=popular&category=rent&region=XX", "Invalid discovery query"],
    ] as const) {
      const before = messages.length;
      const response = await mediaApp.request(path, {}, bindings);
      expect(response.status).toBe(400);
      await Promise.resolve(expect(response.json()).resolves.toEqual({ error }));
      const metadata = messages.slice(before).join("\n");
      const fields = metadata.split(/\s+/);
      expect(fields).toContain("GET");
      expect(fields).toContain(new URL(path, "https://media.test").pathname);
      expect(metadata).toContain("400");
    }
    expect(messages.join("\n")).not.toContain("query-secret-canary");
    expect(calls).toBe(0);
    expect((await mediaApp.request("/media/catalog", { method: "POST" }, bindings)).status).toBe(
      404,
    );
    const failed = await mediaApp.request("/media/catalog?category=trending", {}, bindings);
    expect(failed.status).toBe(503);
    expect(await failed.json()).toEqual({ error: "Movie data is unavailable" });
    expect(calls).toBe(1);
  } finally {
    logger.mockRestore();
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

test("movie route validation failures never seed caches or disclose listener credentials", async () => {
  const tokens: (string | null)[] = [];
  let malformed = true;
  const upstream = Bun.serve({
    hostname: "127.0.0.1",
    port: 0,
    fetch(request) {
      const token = request.headers.get("authorization");
      tokens.push(token);
      return Response.json({
        results: [
          {
            id: 11,
            title: token === "Bearer first-listener-canary" ? "First" : "Second",
            // Normalization does not consume this field; generated validation must still reject it.
            vote_count: malformed ? "invalid" : 42,
            backdrop_path: null,
            future_upstream_field: true,
          },
        ],
      });
    },
  });
  try {
    const first = {
      media: Object.freeze({
        token: "first-listener-canary",
        origin: upstream.url.origin,
      }),
    };
    const second = {
      media: Object.freeze({
        token: "second-listener-canary",
        origin: upstream.url.origin,
      }),
    };
    for (let attempt = 0; attempt < 2; attempt += 1) {
      const failed = await mediaApp.request("/media/catalog", {}, first);
      expect(failed.status).toBe(503);
      expect(await failed.json()).toEqual({ error: "Movie data is unavailable" });
    }
    expect(tokens).toHaveLength(2);
    malformed = false;
    const recovered = await mediaApp.request("/media/catalog", {}, first);
    expect(recovered.status).toBe(200);
    expect(await recovered.json()).toMatchObject({ items: [{ title: "First", artwork: null }] });
    const isolated = await mediaApp.request("/media/catalog", {}, second);
    expect(isolated.status).toBe(200);
    expect(await isolated.json()).toMatchObject({ items: [{ title: "Second" }] });
    expect((await mediaApp.request("/media/catalog", {}, first)).status).toBe(200);
    expect(tokens).toEqual([
      "Bearer first-listener-canary",
      "Bearer first-listener-canary",
      "Bearer first-listener-canary",
      "Bearer second-listener-canary",
    ]);
  } finally {
    await upstream.stop(true);
  }
});

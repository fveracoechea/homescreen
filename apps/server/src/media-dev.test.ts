import { afterEach, beforeEach, expect, spyOn, test } from "bun:test";
import { startMediaDev } from "./media-dev";

const previousToken = process.env.TMDB_API_ACCESS_TOKEN;
const previousKey = process.env.TMDB_API_KEY;

beforeEach(() => {
  delete process.env.TMDB_API_ACCESS_TOKEN;
  delete process.env.TMDB_API_KEY;
});
afterEach(() => {
  if (previousToken === undefined) delete process.env.TMDB_API_ACCESS_TOKEN;
  else process.env.TMDB_API_ACCESS_TOKEN = previousToken;
  if (previousKey === undefined) delete process.env.TMDB_API_KEY;
  else process.env.TMDB_API_KEY = previousKey;
});

test("the movie development listener reports offline mode without exposing household routes or files", async () => {
  let server!: ReturnType<typeof startMediaDev>;
  expect(() => {
    server = startMediaDev(0);
  }).not.toThrow();
  try {
    expect(server?.url).toBeInstanceOf(URL);
    const config = fetch(new URL("media/config", server.url));
    await Promise.resolve(expect(config).resolves.toMatchObject({ status: 200 }));
    await Promise.resolve(
      expect((await config).json()).resolves.toEqual({
        live: false,
      }),
    );
    for (const path of ["/", "/.env", "/status/primary", "/health", "/media/catalog"])
      expect((await fetch(new URL(path, server.url))).status).toBe(404);
    expect(
      (
        await fetch(new URL("media/config", server.url), {
          headers: { origin: "https://evil.example" },
        })
      ).status,
    ).toBe(403);
    expect(
      (await server.fetch(new Request(`http://localhost:${server.port}/media/config`))).status,
    ).toBe(403);
    expect((await fetch(new URL("media/config", server.url), { method: "POST" })).status).toBe(405);
  } finally {
    await server?.stop(true);
  }
});

test("the development listener serves offline configuration on an explicitly selected port", async () => {
  const reservation = Bun.serve({
    hostname: "127.0.0.1",
    port: 0,
    fetch: () => new Response(),
  });
  const port = reservation.port;
  await reservation.stop(true);
  let server!: ReturnType<typeof startMediaDev>;
  expect(() => {
    server = startMediaDev(port);
  }).not.toThrow();
  try {
    expect(server.port).toBe(port);
    const response = await fetch(new URL("media/config", server.url));
    expect(response.status).toBe(200);
    await Promise.resolve(expect(response.json()).resolves.toEqual({ live: false }));
  } finally {
    await server?.stop(true);
  }
});

test("configured movie listeners keep independent cached reads and server-only credentials", async () => {
  const realFetch = globalThis.fetch;
  const requests: Request[] = [];
  const wire = spyOn(globalThis, "fetch").mockImplementation(
    Object.assign(
      async (input: string | URL | Request, init?: RequestInit) => {
        const request =
          input instanceof Request ? new Request(input, init) : new Request(String(input), init);
        const url = new URL(request.url);
        if (url.hostname === "127.0.0.1") return realFetch(input, init);
        expect(url.origin).toBe("https://api.themoviedb.org");
        requests.push(request);
        if (url.pathname.endsWith("/credits")) return Response.json({ cast: [], crew: [] });
        if (url.pathname.endsWith("/videos")) return Response.json({ results: [] });
        if (url.pathname.endsWith("/providers")) return Response.json({ results: {} });
        const film = {
          id: 11,
          title:
            request.headers.get("authorization") === "Bearer first-listener-token"
              ? "First listener"
              : "Second listener",
          media_type: "movie",
        };
        return Response.json(url.pathname === "/3/movie/11" ? film : { results: [film] });
      },
      { preconnect: realFetch.preconnect },
    ),
  );
  process.env.TMDB_API_ACCESS_TOKEN = "first-listener-token";
  process.env.TMDB_API_KEY = "server-only-key";
  const first = startMediaDev(0);
  process.env.TMDB_API_ACCESS_TOKEN = "second-listener-token";
  const second = startMediaDev(0);
  try {
    const config = await realFetch(new URL("media/config", first.url));
    expect(await config.json()).toEqual({ live: true });
    expect(config.headers.get("cache-control")).toBe("no-store");
    expect(requests).toHaveLength(0);
    for (const path of [
      "media/catalog",
      "media/discovery?section=trending&category=today",
      "media/movies/11",
    ]) {
      const response = await realFetch(new URL(path, first.url), {
        headers: { origin: first.url.origin, authorization: "Bearer caller-token" },
      });
      expect(response.status).toBe(200);
      expect(response.headers.get("cache-control")).toBe("no-store");
      expect(response.headers.get("x-content-type-options")).toBe("nosniff");
      const body = await response.text();
      expect(body).toContain("First listener");
      expect(body).not.toContain("listener-token");
      expect(body).not.toContain("server-only-key");
      expect(await (await realFetch(new URL(path, first.url))).text()).toBe(body);
    }
    expect(requests).toHaveLength(6);
    expect(
      requests.every(
        (request) =>
          request.method === "GET" &&
          request.headers.get("authorization") === "Bearer first-listener-token" &&
          !new URL(request.url).searchParams.has("api_key"),
      ),
    ).toBe(true);
    const response = await realFetch(new URL("media/catalog", second.url));
    expect(await response.text()).toContain("Second listener");
    expect(requests).toHaveLength(7);
    expect(requests.at(-1)?.headers.get("authorization")).toBe("Bearer second-listener-token");
  } finally {
    await first.stop(true);
    await second.stop(true);
    wire.mockRestore();
  }
});

test.each([
  ["TMDB_API_KEY", "TMDB_API_ACCESS_TOKEN"],
  ["TMDB_API_ACCESS_TOKEN", "TMDB_API_KEY"],
] as const)(
  "partial TMDB configuration with only %s fails without exposing its value",
  (present, missing) => {
    process.env[present] = "synthetic-partial-secret-canary";
    expect(() => startMediaDev(0)).toThrow(
      new RegExp(`^Invalid app-server environment: ${missing}$`),
    );
  },
);

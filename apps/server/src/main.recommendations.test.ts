import { afterEach, expect, test } from "bun:test";
import { app } from "./main";
import { createBindings } from "./bindings";
import { Config } from "./modules/config/main";

const secret = "synthetic-client-secret-0123456789";
const authorization = `Bearer fixture.${secret}`;
const host = {
  hostname: "127.0.0.1",
  port: 0,
  tls: { key: "synthetic", cert: "synthetic" },
  credentials: [
    { id: "fixture", sha256: new Bun.CryptoHasher("sha256").update(secret).digest("hex") },
  ],
  origins: ["null"],
  entities: { primary: "sensor.synthetic_primary" },
  upstream: { origin: "http://127.0.0.1:1", token: "synthetic-upstream-secret-0123456789" },
};
const servers: Bun.Server<undefined>[] = [];
afterEach(async () => {
  for (const server of servers.splice(0)) await server.stop(true);
});

test("Hono recommendation registration shares admission and validates output without changing status/health", async () => {
  let calls = 0;
  const upstream = Bun.serve({
    hostname: "127.0.0.1",
    port: 0,
    fetch() {
      calls++;
      return Response.json({ results: [{ id: 12 }] });
    },
  });
  servers.push(upstream);
  const bindings = createBindings(
    Config.parse({
      host,
      recommendations: {
        origin: upstream.url.origin,
        accountId: "synthetic-account",
        credentials: { TMDB_API_ACCESS_TOKEN: "synthetic-token", TMDB_API_KEY: "synthetic-key" },
      },
    }),
  );
  const response = await app.request(
    "/recommendations/movies",
    {
      headers: { authorization, origin: "null" },
    },
    bindings,
  );
  expect(response.status).toBe(200);
  expect(await response.json()).toEqual({
    availability: "available",
    data: { results: [{ id: 12 }] },
  });
  expect(response.headers.get("cache-control")).toBe("no-store");
  expect(response.headers.get("access-control-allow-origin")).toBe("null");
  for (const [path, options, status] of [
    ["/recommendations/movies", {}, 401],
    ["/recommendations/movies", { headers: { authorization: "Bearer bad" } }, 401],
    ["/recommendations/movies", { method: "POST" }, 405],
    ["/recommendations/movies", { method: "POST", body: "canary" }, 413],
    [
      "/recommendations/movies",
      { headers: { authorization, origin: "https://untrusted.invalid" } },
      403,
    ],
    ["/recommendations/movies?account=other", { headers: { authorization } }, 404],
    ["/recommendations/movies?url=http://127.0.0.1:1", { headers: { authorization } }, 404],
    ["/recommendations/movies/other", { headers: { authorization } }, 404],
    ["/4/account/other/movie/recommendations", { headers: { authorization } }, 404],
  ] as const)
    expect((await app.request(path, options, bindings)).status).toBe(status);
  expect(calls).toBe(1);
});

test("unconfigured recommendations are section unavailable without requiring TMDB secrets", async () => {
  const bindings = createBindings(Config.parse({ host }));
  expect(
    await (
      await app.request("/recommendations/movies", { headers: { authorization } }, bindings)
    ).json(),
  ).toEqual({ availability: "unavailable" });
  expect(
    await (await app.request("/health", { headers: { authorization } }, bindings)).json(),
  ).toEqual({
    availability: "available",
    version: 1,
  });
});

test("credential replacement retires cached and in-flight recommendation generations even for restored identical bearers", async () => {
  let page = 1;
  let hold = false;
  const started = Promise.withResolvers<void>();
  const release = Promise.withResolvers<void>();
  const upstream = Bun.serve({
    hostname: "127.0.0.1",
    port: 0,
    async fetch() {
      const captured = page;
      if (hold) {
        started.resolve();
        await release.promise;
      }
      return Response.json({ page: captured });
    },
  });
  servers.push(upstream);
  const bindings = createBindings(
    Config.parse({
      host,
      recommendations: {
        origin: upstream.url.origin,
        accountId: "synthetic-account",
        ttlMs: 1,
        credentials: { TMDB_API_ACCESS_TOKEN: "synthetic-token", TMDB_API_KEY: "synthetic-key" },
      },
    }),
  );
  const { replaceCredentials } = bindings;
  const read = async (): Promise<unknown> =>
    (await app.request("/recommendations/movies", { headers: { authorization } }, bindings)).json();
  expect(await read()).toEqual({ availability: "available", data: { page: 1 } });
  expect(() => replaceCredentials([])).toThrow();
  hold = true;
  await Bun.sleep(5);
  const old = read();
  await started.promise;
  replaceCredentials([
    {
      id: "next",
      sha256: new Bun.CryptoHasher("sha256")
        .update("synthetic-other-client-secret-0123")
        .digest("hex"),
    },
  ]);
  replaceCredentials(host.credentials);
  hold = false;
  page = 2;
  release.resolve();
  expect(await old).toEqual({ availability: "unavailable" });
  expect(await read()).toEqual({ availability: "available", data: { page: 2 } });
});

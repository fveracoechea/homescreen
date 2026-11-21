import { expect, test } from "bun:test";
import { app } from "./main";
import { createBindings, replaceCredentials } from "./bindings";
import { Config } from "./modules/config/main";

test("listener bindings isolate admission and upstream credentials across native Hono operations", async () => {
  const servers: Bun.Server<undefined>[] = [];
  try {
    function fixture(name: string) {
      const secret = `synthetic-client-${name}-0123456789`;
      const statusToken = `synthetic-status-${name}-0123456789`;
      const actionToken = `synthetic-action-${name}-0123456789`;
      const tmdbToken = `synthetic-tmdb-${name}`;
      const entity = `sensor.synthetic_${name}`;
      const requests: { path: string; token: string | null }[] = [];
      const upstream = Bun.serve({
        hostname: "127.0.0.1",
        port: 0,
        fetch(request) {
          const path = new URL(request.url).pathname;
          requests.push({ path, token: request.headers.get("authorization") });
          if (path.startsWith("/api/states/"))
            return Response.json({ entity_id: entity, state: name });
          if (path.startsWith("/4/account/")) return Response.json({ page: 1 });
          return Response.json([]);
        },
      });
      servers.push(upstream);
      const bindings = createBindings(
        Config.parse({
          host: {
            hostname: "127.0.0.1",
            port: 0,
            tls: { key: "synthetic", cert: "synthetic" },
            credentials: [
              { id: name, sha256: new Bun.CryptoHasher("sha256").update(secret).digest("hex") },
            ],
            origins: [],
            entities: { primary: entity },
            upstream: { origin: upstream.url.origin, token: statusToken },
          },
          action: {
            origin: upstream.url.origin,
            token: actionToken,
            entity: "input_button.synthetic_primary",
          },
          recommendations: {
            origin: upstream.url.origin,
            accountId: `synthetic-${name}`,
            credentials: {
              TMDB_API_ACCESS_TOKEN: tmdbToken,
              TMDB_API_KEY: `synthetic-key-${name}`,
            },
          },
        }),
      );
      return {
        name,
        bindings,
        requests,
        entity,
        statusToken,
        actionToken,
        tmdbToken,
        authorization: `Bearer ${name}.${secret}`,
      };
    }
    const first = fixture("first");
    const second = fixture("second");
    for (let round = 0; round < 2; round++) {
      await Promise.all(
        [first, second].map(async (scope) => {
          const headers = { authorization: scope.authorization };
          const status = await app.request("/status/primary", { headers }, scope.bindings);
          expect(status.status).toBe(200);
          expect(await status.json()).toEqual({ availability: "available", state: scope.name });
          const action = await app.request(
            "/actions/synthetic-press",
            { method: "POST", headers },
            scope.bindings,
          );
          expect(action.status).toBe(200);
          expect(await action.json()).toEqual({ outcome: "accepted" });
          const recommendations = await app.request(
            "/recommendations/movies",
            { headers },
            scope.bindings,
          );
          expect(recommendations.status).toBe(200);
          expect(await recommendations.json()).toEqual({
            availability: "available",
            data: { page: 1 },
          });
        }),
      );
    }
    for (const path of [
      "/health",
      "/status/primary",
      "/recommendations/movies",
      "/actions/synthetic-press",
    ]) {
      const options = {
        method: path.startsWith("/actions/") ? "POST" : "GET",
        headers: { authorization: first.authorization },
      };
      expect((await app.request(path, options, second.bindings)).status).toBe(401);
    }
    replaceCredentials(first.bindings, second.bindings.settings.host.credentials);
    expect(
      (
        await app.request(
          "/health",
          { headers: { authorization: first.authorization } },
          first.bindings,
        )
      ).status,
    ).toBe(401);
    for (const scope of [first, second])
      expect(
        (
          await app.request(
            "/health",
            { headers: { authorization: second.authorization } },
            scope.bindings,
          )
        ).status,
      ).toBe(200);
    for (const scope of [first, second]) {
      expect(scope.requests).toHaveLength(5);
      expect(scope.requests).toContainEqual({
        path: `/api/states/${scope.entity}`,
        token: `Bearer ${scope.statusToken}`,
      });
      expect(scope.requests).toContainEqual({
        path: "/api/services/input_button/press",
        token: `Bearer ${scope.actionToken}`,
      });
      expect(scope.requests).toContainEqual({
        path: `/4/account/synthetic-${scope.name}/movie/recommendations`,
        token: `Bearer ${scope.tmdbToken}`,
      });
    }
  } finally {
    for (const server of servers) await server.stop(true);
  }
});

test("only validated credential replacement retires the owning recommendation cache", async () => {
  let calls = 0;
  const upstream = Bun.serve({
    hostname: "127.0.0.1",
    port: 0,
    fetch() {
      return Response.json({ page: ++calls });
    },
  });
  try {
    const secret = "synthetic-client-secret-0123456789";
    const settings = Config.parse({
      host: {
        hostname: "127.0.0.1",
        port: 0,
        tls: { key: "synthetic", cert: "synthetic" },
        credentials: [
          { id: "fixture", sha256: new Bun.CryptoHasher("sha256").update(secret).digest("hex") },
        ],
        origins: ["null"],
        entities: { primary: "sensor.synthetic_primary" },
        upstream: { origin: upstream.url.origin, token: "synthetic-upstream-token-0123456789" },
      },
      recommendations: {
        origin: upstream.url.origin,
        accountId: "synthetic-account",
        credentials: { TMDB_API_ACCESS_TOKEN: "synthetic-token", TMDB_API_KEY: "synthetic-key" },
      },
    });
    const first = createBindings(settings);
    const second = createBindings(settings);
    const read = async (bindings: ReturnType<typeof createBindings>): Promise<unknown> =>
      (
        await app.request(
          "/recommendations/movies",
          { headers: { authorization: `Bearer fixture.${secret}` } },
          bindings,
        )
      ).json();
    expect(await read(first)).toEqual({ availability: "available", data: { page: 1 } });
    expect(await read(second)).toEqual({ availability: "available", data: { page: 2 } });
    expect(() => replaceCredentials(first, [])).toThrow("Invalid app server host configuration");
    expect(await read(first)).toEqual({ availability: "available", data: { page: 1 } });
    expect(calls).toBe(2);
    replaceCredentials(first, settings.host.credentials);
    expect(await read(first)).toEqual({ availability: "available", data: { page: 3 } });
    expect(await read(second)).toEqual({ availability: "available", data: { page: 2 } });
    expect(calls).toBe(3);
  } finally {
    await upstream.stop(true);
  }
});

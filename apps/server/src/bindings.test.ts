import { expect, spyOn, test } from "bun:test";

test("native Hono operations reuse clients and transports without sharing upstream credentials", async () => {
  const library = await import("@better-fetch/fetch");
  const schemas = spyOn(library, "createSchema");
  const clients = spyOn(library, "createFetch");
  const { Http } = await import("./modules/http/main");
  const transports = spyOn(Http, "createTransport");
  const servers: Bun.Server<undefined>[] = [];
  try {
    const { app } = await import("./main");
    const { createBindings } = await import("./bindings");
    const { Config } = await import("./modules/config/main");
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
    expect(schemas).toHaveBeenCalledTimes(1);
    const initialClients = clients.mock.calls.length;
    const initialTransports = transports.mock.calls.length;
    for (let round = 0; round < 2; round++) {
      await Promise.all(
        [first, second].map(async (scope) => {
          const headers = { authorization: scope.authorization };
          const status = await app.request("/status/primary", { headers }, scope.bindings);
          expect(await status.json()).toEqual({ availability: "available", state: scope.name });
          const action = await app.request(
            "/actions/synthetic-press",
            { method: "POST", headers },
            scope.bindings,
          );
          expect(await action.json()).toEqual({ outcome: "accepted" });
          const recommendations = await app.request(
            "/recommendations/movies",
            { headers },
            scope.bindings,
          );
          expect(await recommendations.json()).toEqual({
            availability: "available",
            data: { page: 1 },
          });
        }),
      );
      expect(transports).toHaveBeenCalledTimes(initialTransports + 4);
    }
    expect(schemas).toHaveBeenCalledTimes(1);
    expect(clients).toHaveBeenCalledTimes(initialClients);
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
    schemas.mockRestore();
    clients.mockRestore();
    transports.mockRestore();
    for (const server of servers) await server.stop(true);
  }
});

import { expect, test } from "bun:test";
import { app } from "./main";
import { createBindings, replaceCredentials } from "./bindings";
import { Config } from "./modules/config/main";

const secret = "synthetic-client-secret-0123456789";
const settings = {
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

test("health reports only authenticated service availability and protocol version", async () => {
  const bindings = createBindings(Config.parse({ host: settings }));
  const denied = await app.request("/health", {}, bindings);
  expect(denied.status).toBe(401);
  expect(await denied.text()).toBe("Request denied");
  const response = await app.fetch(
    new Request("https://127.0.0.1/health", {
      headers: { authorization: `Bearer fixture.${secret}` },
    }),
    bindings,
  );
  expect(response.status).toBe(200);
  expect(response.headers.get("cache-control")).toBe("no-store");
  return expect(response.json()).resolves.toEqual({ availability: "available", version: 1 });
});

test("route preflight grants only the exact read policy without authenticating or reading upstream", async () => {
  const bindings = createBindings(Config.parse({ host: settings }));
  const response = await app.request(
    "/health",
    {
      method: "OPTIONS",
      headers: {
        origin: "null",
        "access-control-request-method": "GET",
        "access-control-request-headers": "Authorization",
      },
    },
    bindings,
  );
  expect(response.status).toBe(204);
  expect(await response.text()).toBe("");
  expect(response.headers.get("access-control-allow-origin")).toBe("null");
  expect(response.headers.get("access-control-allow-methods")).toBe("GET");
  expect(response.headers.get("access-control-allow-headers")).toBe("Authorization");
  expect(response.headers.get("cache-control")).toBe("no-store");
  expect(response.headers.get("vary")).toBe("Origin");
  expect((await app.request("/health", { headers: { origin: "null" } }, bindings)).status).toBe(
    401,
  );
});

test("all Hono reads share fixed-route, method, origin, body and authentication admission", async () => {
  const bindings = createBindings(Config.parse({ host: settings }));
  for (const path of ["/health", "/status/primary"]) {
    for (const [options, status] of [
      [{}, 401],
      [{ headers: { authorization: "Bearer fixture.wrong" } }, 401],
      [{ method: "HEAD", headers: { authorization: `Bearer fixture.${secret}` } }, 405],
      [{ method: "POST", body: "payload" }, 413],
      [
        {
          headers: { origin: "https://denied.invalid", authorization: `Bearer fixture.${secret}` },
        },
        403,
      ],
      [{ headers: { origin: "null" } }, 401],
    ] as const) {
      const response = await app.request(path, options, bindings);
      expect(response.status).toBe(status);
      expect(response.headers.get("cache-control")).toBe("no-store");
    }
  }
  for (const path of ["/health?secret=canary", "/health/", "/status/unknown", "/actions", "/"])
    expect((await app.request(path, {}, bindings)).status).toBe(404);
  const old = { authorization: `Bearer fixture.${secret}` };
  const nextSecret = "synthetic-rotated-secret-0123456789";
  const next = { authorization: `Bearer next.${nextSecret}`, origin: "null" };
  replaceCredentials(bindings, [
    { id: "next", sha256: new Bun.CryptoHasher("sha256").update(nextSecret).digest("hex") },
  ]);
  expect((await app.request("/health", { headers: old }, bindings)).status).toBe(401);
  expect(() => replaceCredentials(bindings, [{ id: "invalid", sha256: "canary" }])).toThrow(
    "Invalid app server host configuration",
  );
  const response = await app.request("/health", { headers: next }, bindings);
  expect(response.status).toBe(200);
  expect(response.headers.get("access-control-allow-origin")).toBe("null");
  expect(response.headers.get("access-control-allow-credentials")).toBeNull();
});

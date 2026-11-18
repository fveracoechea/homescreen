import { expect, test } from "bun:test";
import { Access } from "./main";

const secret = "synthetic-client-secret-0123456789";
const credentials = [
  { id: "fixture", sha256: new Bun.CryptoHasher("sha256").update(secret).digest("hex") },
];

test("only the explicit synthetic action opt-in admits bodyless POST with exact preflight", () => {
  const settings = { credentials, origins: ["null"] };
  const access = Access.create({
    ...settings,
    readPaths: ["/health"],
    actionPath: "/actions/synthetic-press",
  });
  const headers = { authorization: `Bearer fixture.${secret}` };
  const url = "https://127.0.0.1/actions/synthetic-press";
  expect(Access.create(settings).admit(new Request(url, { method: "POST", headers })).status).toBe(
    404,
  );
  expect(access.admit(new Request(url, { method: "POST", headers })).status).toBe(200);
  expect(access.admit(new Request(url, { method: "POST" })).status).toBe(401);
  expect(access.admit(new Request(url, { headers })).status).toBe(405);
  expect(
    access.admit(new Request("https://127.0.0.1/health", { method: "POST", headers })).status,
  ).toBe(405);
  expect(
    access.admit(new Request(`${url}?entity=canary`, { method: "POST", headers })).status,
  ).toBe(404);
  expect(access.admit(new Request(url, { method: "POST", headers, body: "{}" })).status).toBe(413);
  for (const method of ["POST", "GET"]) {
    const result = access.admit(
      new Request(url, {
        method: "OPTIONS",
        headers: {
          origin: "null",
          "access-control-request-method": method,
          "access-control-request-headers": "authorization",
        },
      }),
    );
    expect(result.status).toBe(method === "POST" ? 204 : 403);
    expect(result.headers.get("access-control-allow-methods")).toBe(
      method === "POST" ? "POST" : null,
    );
  }
});
const request = (token?: string) =>
  new Request("https://127.0.0.1/status/primary", {
    headers: token ? { authorization: `Bearer ${token}` } : {},
  });

test("admission always returns a decision instead of throwing for malformed or denied requests", () => {
  expect(typeof Access.create).toBe("function");
  const access = Access.create({ credentials, origins: ["null"] });
  expect(typeof access?.admit).toBe("function");
  const cases = [
    request(),
    request(`fixture.${secret}`),
    request(`unknown.${secret}`),
    new Request("https://127.0.0.1/status/primary", { headers: { origin: "null" } }),
    new Request("https://127.0.0.1/status/primary", {
      method: "OPTIONS",
      headers: { origin: "null", "access-control-request-method": "GET" },
    }),
    new Request("https://127.0.0.1/status/primary", { headers: { "content-length": "0" } }),
    new Request("https://127.0.0.1/status/primary", {
      method: "OPTIONS",
      headers: {
        origin: "null",
        "access-control-request-method": "GET",
        "access-control-request-headers": "authorization",
      },
    }),
  ];
  for (const value of cases) {
    expect(() => access.admit(value)).not.toThrow();
    expect(access.admit(value) !== undefined).toBe(true);
  }
});

test("only an explicitly provisioned credential admits a read", () => {
  expect(typeof Access.create).toBe("function");
  expect(() => Access.create({ credentials, origins: [] })).not.toThrow();
  const access = Access.create({ credentials, origins: [] });
  expect(access).toHaveProperty("admit", expect.any(Function));
  expect(() => access.admit(request())).not.toThrow();
  expect(access.admit(request()).status).toBe(401);
  expect(access.admit(request("fixture.wrong")).status).toBe(401);
  expect(access.admit(request(`unknown.${secret}`)).status).toBe(401);
  expect(access.admit(request(`fixture.${secret}`)).status).toBe(200);
});

test("explicit host read paths share admission and do not expand the historical default", () => {
  const settings = { credentials, origins: ["null"] };
  const access = Access.create({ ...settings, readPaths: ["/health", "/status/primary"] });
  const legacy = Access.create(settings);
  const headers = { authorization: `Bearer fixture.${secret}` };
  expect(legacy.admit(new Request("https://127.0.0.1/health", { headers })).status).toBe(404);
  for (const path of ["/health", "/status/primary"]) {
    const url = `https://127.0.0.1${path}`;
    expect(access.admit(new Request(url, { headers })).status).toBe(200);
    expect(access.admit(new Request(url)).status).toBe(401);
    expect(access.admit(new Request(`${url}?forward=canary`, { headers })).status).toBe(404);
    expect(access.admit(new Request(url, { method: "POST", headers })).status).toBe(405);
    expect(
      access.admit(new Request(url, { headers: { ...headers, origin: "https://denied.invalid" } }))
        .status,
    ).toBe(403);
  }
});

test("rotation accepts the new credential and revocation denies the old one atomically", () => {
  const access = Access.create({ credentials, origins: [] });
  const next = "synthetic-replacement-012345678901";
  access.replaceCredentials([
    { id: "next", sha256: new Bun.CryptoHasher("sha256").update(next).digest("hex") },
  ]);
  expect(access.admit(request(`fixture.${secret}`)).status).toBe(401);
  expect(access.admit(request(`next.${next}`)).status).toBe(200);
  expect(() => access.replaceCredentials([])).toThrow("Invalid app server host configuration");
  expect(access.admit(request(`next.${next}`)).status).toBe(200);
});

test.each(["null", "https://development.invalid", "https://untrusted.invalid"])(
  "origins restrict callers but never authenticate %s",
  (origin) => {
    const access = Access.create({ credentials, origins: ["null", "https://development.invalid"] });
    const headers = { authorization: `Bearer fixture.${secret}`, origin };
    const accepted = origin !== "https://untrusted.invalid";
    const result = access.admit(new Request("https://127.0.0.1/status/primary", { headers }));
    expect(result.status).toBe(accepted ? 200 : 403);
    expect(result.headers.get("access-control-allow-origin")).toBe(accepted ? origin : null);
    expect(result.headers.has("access-control-allow-credentials")).toBe(false);
    expect(
      access.admit(new Request("https://127.0.0.1/status/primary", { headers: { origin } })).status,
    ).not.toBe(200);
  },
);

test.each([
  "/status/other",
  "/status/sensor.synthetic_a",
  "/actions",
  "/status/primary?url=http://127.0.0.1",
  "/status/%70rimary",
])("unknown route or forwarding %s is denied", (path) => {
  const access = Access.create({ credentials, origins: [] });
  expect(
    access.admit(
      new Request(`https://127.0.0.1${path}`, {
        headers: { authorization: `Bearer fixture.${secret}` },
      }),
    ).status,
  ).toBe(404);
});

test("preflight permits only the configured read and authorization header, without reading status", () => {
  const access = Access.create({ credentials, origins: ["null"] });
  const preflight = (method: string, names: string) =>
    access.admit(
      new Request("https://127.0.0.1/status/primary", {
        method: "OPTIONS",
        headers: {
          origin: "null",
          "access-control-request-method": method,
          "access-control-request-headers": names,
        },
      }),
    );
  expect(preflight("GET", "authorization").status).toBe(204);
  expect(preflight("POST", "authorization").status).toBe(403);
  expect(preflight("GET", "x-forward-url").status).toBe(403);
  expect(
    access.admit(new Request("https://127.0.0.1/status/primary", { method: "POST" })).status,
  ).toBe(405);
});

test("ingress rejects bodies and large headers without consuming an unbounded stream", () => {
  const access = Access.create({ credentials, origins: [] });
  expect(
    access.admit(
      new Request("https://127.0.0.1/status/primary", {
        headers: { authorization: `Bearer fixture.${secret}`, "content-length": "1" },
      }),
    ).status,
  ).toBe(413);
  expect(
    access.admit(
      new Request("https://127.0.0.1/status/primary", {
        headers: { authorization: `Bearer fixture.${secret}`, "x-oversized": "a".repeat(4096) },
      }),
    ).status,
  ).toBe(431);
});

test.each([
  `prefix Bearer fixture.${secret}`,
  `Bearer fixture.${secret}!`,
  `Bearer fixture.${secret} suffix`,
  `Basic fixture.${secret}`,
])("authentication rejects noncanonical credentials %#", (authorization) => {
  expect(
    Access.create({ credentials, origins: [] }).admit(
      new Request("https://127.0.0.1/status/primary", { headers: { authorization } }),
    ).status,
  ).toBe(401);
});

test("admission returns explicit cache and CORS policy", () => {
  const access = Access.create({ credentials, origins: ["null"] });
  const accepted = access.admit(request(`fixture.${secret}`));
  expect(accepted.headers.get("cache-control")).toBe("no-store");
  expect(accepted.headers.get("vary")).toBe("Origin");
  expect(accepted.headers.has("access-control-allow-origin")).toBe(false);
  const preflight = access.admit(
    new Request("https://127.0.0.1/status/primary", {
      method: "OPTIONS",
      headers: {
        origin: "null",
        "access-control-request-method": "GET",
        "access-control-request-headers": "authorization",
      },
    }),
  );
  expect(preflight.headers.get("access-control-allow-methods")).toBe("GET");
  expect(preflight.headers.get("access-control-allow-headers")).toBe("Authorization");
  expect(
    access.admit(
      new Request("https://127.0.0.1/status/primary", {
        method: "OPTIONS",
        headers: {
          "access-control-request-method": "GET",
          "access-control-request-headers": "authorization",
        },
      }),
    ).status,
  ).toBe(403);
  expect(
    access.admit(
      new Request("https://127.0.0.1/status/primary", {
        method: "OPTIONS",
        headers: {
          origin: "null",
          "access-control-request-method": "GET",
        },
      }),
    ).status,
  ).toBe(403);
});

test("body-free ingress has exact byte and URL limits", () => {
  const access = Access.create({ credentials, origins: [] });
  expect(
    access.admit(
      new Request("https://127.0.0.1/status/primary", { headers: { a: "b".repeat(4095) } }),
    ).status,
  ).toBe(401);
  const url = `https://127.0.0.1/${"x".repeat(494)}`;
  expect(url.length).toBe(512);
  expect(access.admit(new Request(url)).status).toBe(404);
  expect(access.admit(new Request(`${url}x`)).status).toBe(431);
  expect(
    access.admit(
      new Request("https://127.0.0.1/status/primary", {
        headers: { "transfer-encoding": "chunked" },
      }),
    ).status,
  ).toBe(413);
  expect(
    access.admit(new Request("https://127.0.0.1/status/primary", { method: "POST", body: "x" }))
      .status,
  ).toBe(413);
  expect(
    access.admit(
      new Request("https://127.0.0.1/status/primary", {
        headers: { authorization: `Bearer fixture.${secret}`, "content-length": "0" },
      }),
    ).status,
  ).toBe(200);
});

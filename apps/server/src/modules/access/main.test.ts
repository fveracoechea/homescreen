import { expect, test } from "bun:test";
import { Access } from "./main";

const secret = "synthetic-client-secret-0123456789";
const credentials = [
  { id: "fixture", sha256: new Bun.CryptoHasher("sha256").update(secret).digest("hex") },
];
const authorization = `Bearer fixture.${secret}`;
const request = (token?: string) =>
  new Request("https://127.0.0.1/status/primary", {
    headers: token ? { authorization: `Bearer ${token}` } : {},
  });

test("only the explicit synthetic action opt-in admits bodyless POST with exact preflight", () => {
  const settings = { credentials, origins: ["null"] };
  const state = Access.prepare({
    ...settings,
    readPaths: ["/health"],
    actionPath: "/actions/synthetic-press",
  });
  const headers = { authorization };
  const url = "https://127.0.0.1/actions/synthetic-press";
  expect(
    Access.admit(Access.prepare(settings), new Request(url, { method: "POST", headers })),
  ).toMatchObject({ status: 404 });
  expect(Access.admit(state, new Request(url, { method: "POST", headers })).status).toBe(200);
  expect(Access.admit(state, new Request(url, { method: "POST" })).status).toBe(401);
  expect(Access.admit(state, new Request(url, { headers })).status).toBe(405);
  expect(
    Access.admit(state, new Request("https://127.0.0.1/health", { method: "POST", headers }))
      .status,
  ).toBe(405);
  expect(
    Access.admit(state, new Request(`${url}?entity=canary`, { method: "POST", headers })).status,
  ).toBe(404);
  expect(
    Access.admit(state, new Request(url, { method: "POST", headers, body: "{}" })).status,
  ).toBe(413);
  for (const method of ["POST", "GET"]) {
    const result = Access.admit(
      state,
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

test("only an explicitly provisioned credential admits a read", () => {
  const state = Access.prepare({ credentials, origins: [] });
  expect(Access.admit(state, request()).status).toBe(401);
  expect(Access.admit(state, request("fixture.wrong")).status).toBe(401);
  expect(Access.admit(state, request("fixture.synthetic-wrong-secret-0123456789")).status).toBe(
    401,
  );
  expect(Access.admit(state, request(`unknown.${secret}`)).status).toBe(401);
  expect(Access.admit(state, request(`fixture.${secret}`)).status).toBe(200);
});

test("missing origins are permitted but opaque origins require explicit admission", () => {
  const state = Access.prepare({ credentials, origins: [] });
  expect(Access.admit(state, request(`fixture.${secret}`)).status).toBe(200);
  const opaque = Access.admit(
    state,
    new Request("https://127.0.0.1/status/primary", {
      headers: { authorization, origin: "null" },
    }),
  );
  expect(opaque.status).toBe(403);
  expect(opaque.headers.has("access-control-allow-origin")).toBe(false);
});

test("explicit host read paths share admission and do not expand the historical default", () => {
  const settings = { credentials, origins: ["null"] };
  const state = Access.prepare({ ...settings, readPaths: ["/health", "/status/primary"] });
  const legacy = Access.prepare(settings);
  const headers = { authorization };
  expect(Access.admit(legacy, new Request("https://127.0.0.1/health", { headers })).status).toBe(
    404,
  );
  for (const path of ["/health", "/status/primary"]) {
    const url = `https://127.0.0.1${path}`;
    expect(Access.admit(state, new Request(url, { headers })).status).toBe(200);
    expect(Access.admit(state, new Request(url)).status).toBe(401);
    expect(Access.admit(state, new Request(`${url}?forward=canary`, { headers })).status).toBe(404);
    expect(Access.admit(state, new Request(url, { method: "POST", headers })).status).toBe(405);
    expect(
      Access.admit(
        state,
        new Request(url, { headers: { ...headers, origin: "https://denied.invalid" } }),
      ).status,
    ).toBe(403);
  }
});

test("rotation atomically replaces only the owning listener's credentials after validation", () => {
  const first = Access.prepare({ credentials, origins: [] });
  const second = Access.prepare({ credentials, origins: [] });
  const next = "synthetic-replacement-012345678901";
  Access.replaceCredentials(first, [
    { id: "next", sha256: new Bun.CryptoHasher("sha256").update(next).digest("hex") },
  ]);
  expect(Access.admit(first, request(`fixture.${secret}`)).status).toBe(401);
  expect(Access.admit(first, request(`next.${next}`)).status).toBe(200);
  expect(Access.admit(second, request(`fixture.${secret}`)).status).toBe(200);
  expect(Access.admit(second, request(`next.${next}`)).status).toBe(401);
  for (const invalid of [
    [],
    [{ id: "next", sha256: "canary" }],
    [...credentials, ...credentials],
  ]) {
    expect(() => Access.replaceCredentials(first, invalid)).toThrow(
      "Invalid app server host configuration",
    );
    expect(Access.admit(first, request(`next.${next}`)).status).toBe(200);
    expect(Access.admit(first, request(`fixture.${secret}`)).status).toBe(401);
  }
});

test.each(["null", "https://development.invalid", "https://untrusted.invalid"])(
  "origins restrict callers but never authenticate %s",
  (origin) => {
    const state = Access.prepare({ credentials, origins: ["null", "https://development.invalid"] });
    const headers = { authorization, origin };
    const accepted = origin !== "https://untrusted.invalid";
    const result = Access.admit(
      state,
      new Request("https://127.0.0.1/status/primary", { headers }),
    );
    expect(result.status).toBe(accepted ? 200 : 403);
    expect(result.headers.get("access-control-allow-origin")).toBe(accepted ? origin : null);
    expect(result.headers.has("access-control-allow-credentials")).toBe(false);
    expect(
      Access.admit(state, new Request("https://127.0.0.1/status/primary", { headers: { origin } }))
        .status,
    ).toBe(accepted ? 401 : 403);
  },
);

test.each([
  "/status/other",
  "/status/sensor.synthetic_a",
  "/actions",
  "/status/primary?url=http://127.0.0.1",
  "/status/%70rimary",
])("unknown route or forwarding %s is denied", (path) => {
  const state = Access.prepare({ credentials, origins: [] });
  expect(
    Access.admit(state, new Request(`https://127.0.0.1${path}`, { headers: { authorization } }))
      .status,
  ).toBe(404);
});

test("preflight permits only the configured read and authorization header", () => {
  const state = Access.prepare({ credentials, origins: ["null"] });
  const preflight = (method: string, names: string) =>
    Access.admit(
      state,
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
  expect(preflight("GET", "Authorization").status).toBe(204);
  expect(preflight("POST", "authorization").status).toBe(403);
  expect(preflight("GET", "x-forward-url").status).toBe(403);
  expect(preflight("GET", "authorization, x-forward-url").status).toBe(403);
  expect(
    Access.admit(state, new Request("https://127.0.0.1/status/primary", { method: "POST" })).status,
  ).toBe(405);
});

test("ingress rejects bodies and large headers without consuming an unbounded stream", () => {
  const state = Access.prepare({ credentials, origins: [] });
  expect(
    Access.admit(
      state,
      new Request("https://127.0.0.1/status/primary", {
        headers: { authorization, "content-length": "1" },
      }),
    ).status,
  ).toBe(413);
  expect(
    Access.admit(
      state,
      new Request("https://127.0.0.1/status/primary", {
        headers: { authorization, "x-oversized": "a".repeat(4096) },
      }),
    ).status,
  ).toBe(431);
});

test.each([
  `prefix Bearer fixture.${secret}`,
  `Bearer fixture.${secret}!`,
  `Bearer fixture.${secret} suffix`,
  `Basic fixture.${secret}`,
])("authentication rejects noncanonical credentials %#", (value) => {
  const state = Access.prepare({ credentials, origins: [] });
  expect(
    Access.admit(
      state,
      new Request("https://127.0.0.1/status/primary", {
        headers: { authorization: value },
      }),
    ).status,
  ).toBe(401);
});

test("admission returns explicit cache and CORS policy", () => {
  const state = Access.prepare({ credentials, origins: ["null"] });
  const accepted = Access.admit(state, request(`fixture.${secret}`));
  expect(accepted.headers.get("cache-control")).toBe("no-store");
  expect(accepted.headers.get("vary")).toBe("Origin");
  expect(accepted.headers.has("access-control-allow-origin")).toBe(false);
  const preflight = Access.admit(
    state,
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
  for (const headers of [
    { "access-control-request-method": "GET", "access-control-request-headers": "authorization" },
    { origin: "null", "access-control-request-method": "GET" },
  ]) {
    expect(
      Access.admit(
        state,
        new Request("https://127.0.0.1/status/primary", { method: "OPTIONS", headers }),
      ).status,
    ).toBe(403);
  }
});

test("body-free ingress has exact byte and URL limits", () => {
  const state = Access.prepare({ credentials, origins: [] });
  expect(
    Access.admit(
      state,
      new Request("https://127.0.0.1/status/primary", { headers: { a: "b".repeat(4095) } }),
    ).status,
  ).toBe(401);
  const url = `https://127.0.0.1/${"x".repeat(494)}`;
  expect(url.length).toBe(512);
  expect(Access.admit(state, new Request(url)).status).toBe(404);
  expect(Access.admit(state, new Request(`${url}x`)).status).toBe(431);
  expect(
    Access.admit(
      state,
      new Request("https://127.0.0.1/status/primary", {
        headers: { "transfer-encoding": "chunked" },
      }),
    ).status,
  ).toBe(413);
  expect(
    Access.admit(
      state,
      new Request("https://127.0.0.1/status/primary", { method: "POST", body: "x" }),
    ).status,
  ).toBe(413);
  expect(
    Access.admit(
      state,
      new Request("https://127.0.0.1/status/primary", {
        headers: { authorization, "content-length": "0" },
      }),
    ).status,
  ).toBe(200);
});

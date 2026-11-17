import { afterEach, expect, test } from "bun:test";
import { AppServer } from "./main";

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
  upstream: { origin: "http://127.0.0.1:1", token: "synthetic-status-upstream-0123456789" },
};
const servers: Bun.Server<undefined>[] = [];
afterEach(async () => {
  for (const server of servers.splice(0)) await server.stop(true);
});

test("denied action inputs cause zero writes and unconfigured execution reports not submitted", async () => {
  let calls = 0;
  const upstream = Bun.serve({
    hostname: "127.0.0.1",
    port: 0,
    fetch() {
      calls++;
      return Response.json([]);
    },
  });
  servers.push(upstream);
  const service = AppServer.create({
    host,
    action: {
      origin: upstream.url.origin,
      token: "synthetic-action-upstream-secret",
      entity: "input_button.synthetic_primary",
    },
  });
  const path = "/actions/synthetic-press";
  for (const [suffix, options, expected] of [
    [path, { method: "POST" }, 401],
    [path, { method: "POST", headers: { authorization: "Bearer fixture.wrong" } }, 401],
    [path, { method: "POST", headers: { authorization, origin: "https://denied.invalid" } }, 403],
    [path, { method: "GET", headers: { authorization } }, 405],
    [path, { method: "PUT", headers: { authorization } }, 405],
    [path, { method: "POST", headers: { authorization }, body: "{}" }, 413],
    [path, { method: "POST", headers: { authorization, "content-length": "1" } }, 413],
    [path, { method: "POST", headers: { authorization, "transfer-encoding": "chunked" } }, 413],
    [path + "?entity=input_button.other", { method: "POST", headers: { authorization } }, 404],
    [path + "?parameters={}", { method: "POST", headers: { authorization } }, 404],
    ["/actions/unknown", { method: "POST", headers: { authorization } }, 404],
    [path + "/", { method: "POST", headers: { authorization } }, 404],
  ] as const) {
    const result = await service.app.request(suffix, options);
    expect(result.status).toBe(expected);
    expect(await result.text()).toBe("Request denied");
  }
  const result = await AppServer.create({ host }).app.request(path, {
    method: "POST",
    headers: { authorization },
  });
  expect(await result.json()).toEqual({ outcome: "not_submitted" });
  expect(calls).toBe(0);
});

test("credential revocation prevents pending submission but cannot undo an admitted upstream action", async () => {
  let calls = 0;
  const started = Promise.withResolvers<void>();
  const release = Promise.withResolvers<void>();
  const upstream = Bun.serve({
    hostname: "127.0.0.1",
    port: 0,
    async fetch() {
      calls++;
      started.resolve();
      await release.promise;
      return Response.json([]);
    },
  });
  servers.push(upstream);
  const service = AppServer.create({
    host,
    action: {
      origin: upstream.url.origin,
      token: "synthetic-action-upstream-secret",
      entity: "input_button.synthetic_primary",
    },
  });
  const next = "synthetic-rotated-secret-0123456789";
  const credentials = [
    { id: "next", sha256: new Bun.CryptoHasher("sha256").update(next).digest("hex") },
  ];
  const pending = service.app.request("/actions/synthetic-press", {
    method: "POST",
    headers: { authorization },
  });
  service.replaceCredentials(credentials);
  expect(await (await pending).json()).toEqual({ outcome: "not_submitted" });
  expect(calls).toBe(0);
  const submitted = service.app.request("/actions/synthetic-press", {
    method: "POST",
    headers: { authorization: `Bearer next.${next}` },
  });
  await started.promise;
  service.replaceCredentials(host.credentials);
  release.resolve();
  expect(await (await submitted).json()).toEqual({ outcome: "accepted" });
  expect(calls).toBe(1);
});

test("one authenticated bodyless action submits only the immutable configured synthetic operation", async () => {
  let calls = 0;
  const upstream = Bun.serve({
    hostname: "127.0.0.1",
    port: 0,
    async fetch(request) {
      calls++;
      expect(request.method).toBe("POST");
      expect(new URL(request.url).pathname).toBe("/api/services/input_button/press");
      expect(request.headers.get("authorization")).toBe("Bearer synthetic-action-upstream-secret");
      expect(await request.json()).toEqual({ entity_id: "input_button.synthetic_primary" });
      return Response.json([]);
    },
  });
  servers.push(upstream);
  const action = {
    origin: upstream.url.origin,
    token: "synthetic-action-upstream-secret",
    entity: "input_button.synthetic_primary",
  };
  const { app } = AppServer.create({ host, action });
  action.entity = "input_button.forbidden";
  const response = await app.request("/actions/synthetic-press", {
    method: "POST",
    headers: { authorization },
  });
  expect(response.status).toBe(200);
  expect(await response.json()).toEqual({ outcome: "accepted" });
  expect(response.headers.get("cache-control")).toBe("no-store");
  expect(calls).toBe(1);
});

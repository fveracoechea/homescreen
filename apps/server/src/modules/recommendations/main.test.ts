import { afterEach, expect, test } from "bun:test";
import { Recommendations } from "./main";

const servers: Bun.Server<undefined>[] = [];
afterEach(async () => {
  for (const server of servers.splice(0)) await server.stop(true);
});
const authorization = "Bearer fixture.synthetic-client-secret-0123456789";
const credentials = {
  TMDB_API_ACCESS_TOKEN: "synthetic-tmdb-token",
  TMDB_API_KEY: "synthetic-tmdb-key",
};

function fixture(handler: (request: Request) => Response | Promise<Response>) {
  let calls = 0;
  const server = Bun.serve({
    hostname: "127.0.0.1",
    port: 0,
    fetch(request) {
      calls++;
      return handler(request);
    },
  });
  servers.push(server);
  const config = {
    origin: server.url.origin,
    accountId: "synthetic-account-a",
    credentials,
    ttlMs: 1000,
    capacity: 2,
    totalMs: 250,
    bodyMs: 100,
    maxBytes: 4096,
  };
  const service = Recommendations.create(Recommendations.parseConfig(config));
  const read = (token = authorization) =>
    service.read({
      request: new Request("https://127.0.0.1/recommendations/movies", {
        headers: { authorization: token },
      }),
      isCurrent: () => true,
    });
  return { service, config, read, calls: () => calls };
}

test("a fixed server-owned account read validates upstream and reuses only its credential-scoped cache", async () => {
  const f = fixture((request) => {
    const url = new URL(request.url);
    expect(url.pathname).toBe("/4/account/synthetic-account-a/movie/recommendations");
    expect(url.searchParams.get("page")).toBe("1");
    expect(url.searchParams.get("language")).toBe("en-US");
    expect(request.headers.get("authorization")).toBe("Bearer synthetic-tmdb-token");
    return Response.json({ results: [{ id: 12, title: "Synthetic movie" }], extra: "ignored" });
  });
  const expected = {
    availability: "available" as const,
    data: { results: [{ id: 12, title: "Synthetic movie" }] },
  };
  expect(await f.read()).toEqual(expected);
  expect(await f.read()).toEqual(expected);
  expect(f.calls()).toBe(1);
  expect(await f.read("Bearer next.synthetic-rotated-client-secret")).toEqual(expected);
  expect(f.calls()).toBe(2);
});

test("cache capacity evicts old credential scopes and expiry fetches fresh data", async () => {
  const f = fixture(() => Response.json({ page: 1 }));
  await f.read();
  await f.read("Bearer two");
  await f.read("Bearer three");
  await f.read();
  expect(f.calls()).toBe(4);
  f.service.replace({ ...f.config, ttlMs: 1 });
  await f.read();
  await Bun.sleep(5);
  await f.read();
  expect(f.calls()).toBe(6);
});

test("errors and secret-bearing output never become cached success", async () => {
  let body: unknown = { results: [{ title: credentials.TMDB_API_ACCESS_TOKEN }] };
  const f = fixture(() => Response.json(body));
  expect(await f.read()).toEqual({ availability: "unavailable" });
  body = { results: [{ title: credentials.TMDB_API_KEY }] };
  expect(await f.read()).toEqual({ availability: "unavailable" });
  body = { results: [{ title: "synthetic-client-secret-0123456789" }] };
  expect(await f.read()).toEqual({ availability: "unavailable" });
  body = { results: [{ id: "invalid" }] };
  expect(await f.read()).toEqual({ availability: "unavailable" });
  body = { results: [{}] };
  expect(await f.read()).toEqual({ availability: "available", data: { results: [{}] } });
  expect(f.calls()).toBe(5);
});

test("replacement cancels and discards old account/config results and invalid replacement is atomic", async () => {
  const started = Promise.withResolvers<void>();
  const release = Promise.withResolvers<void>();
  const f = fixture(async () => {
    started.resolve();
    await release.promise;
    return Response.json({ page: 9 });
  });
  const old = f.read();
  await started.promise;
  expect(() => f.service.replace({ ...f.config, accountId: 12 })).toThrow();
  f.service.replace({
    ...f.config,
    accountId: "synthetic-account-b",
    credentials: { ...credentials, TMDB_API_ACCESS_TOKEN: "synthetic-next-token" },
  });
  release.resolve();
  expect(await old).toEqual({ availability: "unavailable" });
  expect(await f.read()).toEqual({ availability: "available", data: { page: 9 } });
  expect(f.calls()).toBe(2);
});

test("revoked or externally cancelled reads cannot commit cache entries", async () => {
  const started = Promise.withResolvers<void>();
  const release = Promise.withResolvers<void>();
  const f = fixture(async () => {
    started.resolve();
    await release.promise;
    return Response.json({});
  });
  let current = true;
  const request = new Request("https://127.0.0.1/recommendations/movies", {
    headers: { authorization },
  });
  const pending = f.service.read({ request, isCurrent: () => current });
  await started.promise;
  current = false;
  release.resolve();
  expect(await pending).toEqual({ availability: "unavailable" });
  expect(await f.read()).toEqual({ availability: "available", data: {} });
  expect(f.calls()).toBe(2);
  const controller = new AbortController();
  controller.abort();
  expect(
    await f.service.read({
      request: new Request(request, { signal: controller.signal }),
      isCurrent: () => true,
    }),
  ).toEqual({ availability: "unavailable" });
});

test("cache values cannot be changed by a previous reader", async () => {
  const f = fixture(() => Response.json({ page: 1 }));
  const first = await f.read();
  if (first.availability !== "available") throw new Error("Expected recommendations");
  first.data.page = 999;
  expect(await f.read()).toEqual({ availability: "available", data: { page: 1 } });
  expect(f.calls()).toBe(1);
});

test("redaction rejects JSON-escaped server secrets too", async () => {
  const key = 'synthetic-escaped-"key';
  const f = fixture(() => Response.json({ results: [{ title: key }] }));
  f.service.replace({ ...f.config, credentials: { ...credentials, TMDB_API_KEY: key } });
  expect(await f.read()).toEqual({ availability: "unavailable" });
});

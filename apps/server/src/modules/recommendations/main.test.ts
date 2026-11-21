import { afterEach, expect, setSystemTime, test } from "bun:test";
import { Recommendations } from "./main";
import type { RecommendationSettings } from "./config";

const servers: Bun.Server<undefined>[] = [];
afterEach(async () => {
  setSystemTime();
  for (const server of servers.splice(0)) await server.stop(true);
});
const authorization = "Bearer fixture.synthetic-client-secret-0123456789";
const credentials = {
  TMDB_API_ACCESS_TOKEN: "synthetic-tmdb-token",
  TMDB_API_KEY: "synthetic-tmdb-key",
};

function fixture(
  handler: (request: Request) => Response | Promise<Response>,
  settings: Partial<RecommendationSettings> = {},
) {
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
    ...settings,
  };
  const state = Recommendations.prepare(Recommendations.parseConfig(config));
  const read = (token = authorization) =>
    Recommendations.read(state, {
      request: new Request("https://127.0.0.1/recommendations/movies", {
        headers: { authorization: token },
      }),
      isCurrent: () => true,
    });
  return { state, read, origin: server.url.origin, calls: () => calls };
}

test("unconfigured listener data remains unavailable before and after retirement", async () => {
  const preparing = Promise.resolve().then(() => Recommendations.prepare(undefined));
  expect(await preparing.catch(() => undefined)).toBeDefined();
  const state = await preparing;
  const input = {
    request: new Request("https://127.0.0.1/recommendations/movies"),
    isCurrent: () => true,
  };
  expect(await Recommendations.read(state, input).catch(() => undefined)).toEqual({
    availability: "unavailable",
  });
  expect(() => Recommendations.retire(state)).not.toThrow();
  expect(await Recommendations.read(state, input).catch(() => undefined)).toEqual({
    availability: "unavailable",
  });
});

test("a fixed server-owned account read validates upstream and reuses only its credential-scoped cache", async () => {
  const requests: {
    path: string;
    page: string | null;
    language: string | null;
    token: string | null;
  }[] = [];
  const f = fixture((request) => {
    const url = new URL(request.url);
    requests.push({
      path: url.pathname,
      page: url.searchParams.get("page"),
      language: url.searchParams.get("language"),
      token: request.headers.get("authorization"),
    });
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
  expect(requests).toEqual(
    Array.from({ length: 2 }, () => ({
      path: "/4/account/synthetic-account-a/movie/recommendations",
      page: "1",
      language: "en-US",
      token: "Bearer synthetic-tmdb-token",
    })),
  );
});

test("caller-selected query values never reach the configured upstream", async () => {
  const f = fixture(() => Response.json({ page: 1 }));
  expect(
    await Recommendations.read(f.state, {
      request: new Request("https://127.0.0.1/recommendations/movies?account=other", {
        headers: { authorization },
      }),
      isCurrent: () => true,
    }).catch(() => undefined),
  ).toEqual({ availability: "unavailable" });
  expect(f.calls()).toBe(0);
});

test("cache capacity evicts the oldest credential scope without discarding newer entries", async () => {
  const f = fixture(() => Response.json({ page: 1 }));
  const expected = { availability: "available" as const, data: { page: 1 } };
  expect(await f.read()).toEqual(expected);
  expect(await f.read("Bearer two")).toEqual(expected);
  expect(await f.read("Bearer three")).toEqual(expected);
  expect(await f.read("Bearer two")).toEqual(expected);
  expect(f.calls()).toBe(3);
  expect(await f.read()).toEqual(expected);
  expect(f.calls()).toBe(4);
});

test("cache entries expire at the configured TTL, not before", async () => {
  setSystemTime(10000);
  const f = fixture(() => Response.json({ page: f.calls() }), { ttlMs: 100 });
  expect(await f.read()).toEqual({ availability: "available", data: { page: 1 } });
  setSystemTime(10099);
  expect(await f.read()).toEqual({ availability: "available", data: { page: 1 } });
  expect(f.calls()).toBe(1);
  setSystemTime(10100);
  expect(await f.read()).toEqual({ availability: "available", data: { page: 2 } });
  expect(f.calls()).toBe(2);
});

test("overlapping reads for one device do not evict another device's fresh cache", async () => {
  const started = Promise.withResolvers<void>();
  const release = Promise.withResolvers<void>();
  const f = fixture(async () => {
    const page = f.calls();
    if (page === 1) {
      started.resolve();
      await release.promise;
    }
    return Response.json({ page });
  });
  const pending = f.read();
  await started.promise;
  expect(await f.read("Bearer other")).toEqual({
    availability: "available",
    data: { page: 2 },
  });
  expect(await f.read()).toEqual({ availability: "available", data: { page: 3 } });
  release.resolve();
  expect(await pending).toEqual({ availability: "available", data: { page: 1 } });
  expect(await f.read("Bearer other")).toEqual({
    availability: "available",
    data: { page: 2 },
  });
  expect(f.calls()).toBe(3);
});

test("errors and secret-bearing output never become cached success", async () => {
  let body: unknown = { results: [{ title: credentials.TMDB_API_ACCESS_TOKEN }] };
  const f = fixture(() => Response.json(body));
  expect(await f.read()).toEqual({ availability: "unavailable" });
  body = { results: [{ title: credentials.TMDB_API_KEY }] };
  expect(await f.read()).toEqual({ availability: "unavailable" });
  body = { results: [{ title: "synthetic-client-secret-0123456789" }] };
  expect(await f.read()).toEqual({ availability: "unavailable" });
  body = { results: [{ title: "synthetic-account-a" }] };
  expect(await f.read()).toEqual({ availability: "unavailable" });
  body = { results: [{ title: f.origin }] };
  expect(await f.read()).toEqual({ availability: "unavailable" });
  body = { results: [{ id: "invalid" }] };
  expect(await f.read()).toEqual({ availability: "unavailable" });
  body = { results: [{}] };
  expect(await f.read()).toEqual({ availability: "available", data: { results: [{}] } });
  expect(f.calls()).toBe(7);
});

test("retirement cancels old work and prevents it from entering the next cache generation", async () => {
  const started = Promise.withResolvers<void>();
  const release = Promise.withResolvers<void>();
  const f = fixture(async () => {
    started.resolve();
    await release.promise;
    return Response.json({ page: f.calls() });
  });
  const old = f.read();
  await started.promise;
  expect(() => Recommendations.retire(f.state)).not.toThrow();
  release.resolve();
  expect(await old).toEqual({ availability: "unavailable" });
  expect(await f.read()).toEqual({ availability: "available", data: { page: 2 } });
  expect(await f.read()).toEqual({ availability: "available", data: { page: 2 } });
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
  const pending = Recommendations.read(f.state, { request, isCurrent: () => current });
  await started.promise;
  current = false;
  release.resolve();
  expect(await pending).toEqual({ availability: "unavailable" });
  expect(await f.read()).toEqual({ availability: "available", data: {} });
  expect(f.calls()).toBe(2);
  const controller = new AbortController();
  controller.abort();
  expect(
    await Recommendations.read(f.state, {
      request: new Request(request, { signal: controller.signal }),
      isCurrent: () => true,
    }),
  ).toEqual({ availability: "unavailable" });
});

test("cache values cannot be changed by a previous reader", async () => {
  const f = fixture(() => Response.json({ page: 1 }));
  const first = await f.read();
  expect(first).toEqual({ availability: "available", data: { page: 1 } });
  if (first.availability === "available") first.data.page = 999;
  expect(await f.read()).toEqual({ availability: "available", data: { page: 1 } });
  expect(f.calls()).toBe(1);
});

test("redaction rejects JSON-escaped server secrets too", async () => {
  const key = 'synthetic-escaped-"key';
  const f = fixture(() => Response.json({ results: [{ title: `prefix ${key} suffix` }] }), {
    credentials: { ...credentials, TMDB_API_KEY: key },
  });
  expect(await f.read()).toEqual({ availability: "unavailable" });
});

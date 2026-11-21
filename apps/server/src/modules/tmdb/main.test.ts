import { afterEach, beforeEach, expect, mock, spyOn, test } from "bun:test";
import { getResponse, http, HttpResponse } from "msw";
import { Tmdb } from "./main";

const realFetch = globalThis.fetch;
beforeEach(() => {
  spyOn(globalThis, "fetch").mockImplementation(
    Object.assign(
      (input: string | URL | Request, init?: RequestInit) => {
        if (
          !["127.0.0.1", "[::1]"].includes(
            new URL(input instanceof Request ? input.url : String(input)).hostname,
          )
        )
          throw new Error("Unexpected external fixture request");
        return realFetch(input, init);
      },
      { preconnect: realFetch.preconnect },
    ),
  );
});
afterEach(() => mock.restore());

async function invoke(settings: unknown, route: unknown, options: unknown): Promise<unknown> {
  const result: unknown = Reflect.apply(Tmdb.request, undefined, [settings, route, options]);
  return result;
}

test("TMDB rejects untyped routes and execution overrides before transport", async () => {
  let calls = 0;
  const upstream = Bun.serve({
    hostname: "127.0.0.1",
    port: 0,
    fetch() {
      calls += 1;
      return Response.json({ results: [{ id: 11 }] });
    },
  });
  try {
    const settings = Object.freeze({ origin: upstream.url.origin, token: "policy-canary" });
    for (const route of [
      "@get/3/account/1",
      "@get/3/authentication/session/delete",
      `${upstream.url.origin}/3/movie/popular`,
      "toString",
    ]) {
      await Promise.resolve(
        expect(invoke(settings, route, {})).rejects.toThrow("Invalid TMDB request"),
      );
    }
    for (const key of [
      "disableValidation",
      "customFetchImpl",
      "headers",
      "auth",
      "baseURL",
      "method",
      "retry",
      "plugins",
      "onRequest",
      "output",
      "throw",
      "redirect",
      "body",
    ]) {
      await Promise.resolve(
        expect(
          invoke(settings, "@get/3/movie/popular", { query: {}, [key]: false }),
        ).rejects.toThrow("Invalid TMDB request"),
      );
    }
    for (const [route, options] of [
      ["@get/3/movie/popular", { params: {} }],
      ["@get/3/movie/:movie_id/watch/providers", { params: { movie_id: 11 }, query: {} }],
    ]) {
      await Promise.resolve(
        expect(invoke(settings, route, options)).rejects.toThrow("Invalid TMDB request"),
      );
    }
    await Promise.resolve(
      expect(
        invoke(settings, "@get/3/movie/popular", { query: { api_key: "override" } }),
      ).rejects.toThrow(),
    );
    await Promise.resolve(
      expect(
        invoke(settings, "@get/3/movie/:movie_id", { params: { movie_id: "bad" }, query: {} }),
      ).rejects.toThrow(),
    );
    expect(calls).toBe(0);
    await Promise.resolve(
      expect(Tmdb.request(settings, "@get/3/movie/popular", { query: {} })).resolves.toEqual({
        results: [{ id: 11 }],
      }),
    );
    expect(calls).toBe(1);
  } finally {
    await upstream.stop(true);
  }
});

test("TMDB scopes credentials and preserves generated params, query and optional response fields", async () => {
  const requests: { path: string; authorization: string | null; method: string }[] = [];
  const upstream = Bun.serve({
    hostname: "127.0.0.1",
    port: 0,
    fetch(request) {
      const url = new URL(request.url);
      requests.push({
        path: url.pathname + url.search,
        authorization: request.headers.get("authorization"),
        method: request.method,
      });
      return Response.json({ id: 11, poster_path: null, unrelated: true });
    },
  });
  try {
    const first = Object.freeze({ token: "first-token", origin: upstream.url.origin });
    const second = Object.freeze({ token: "second-token", origin: upstream.url.origin });
    for (const settings of [first, second, first]) {
      await Promise.resolve(
        expect(
          Tmdb.request(settings, "@get/3/movie/:movie_id", {
            params: { movie_id: 11 },
            query: { language: "en-US" },
          }),
        ).resolves.toEqual({ id: 11, poster_path: null }),
      );
    }
    expect(requests).toEqual([
      { path: "/3/movie/11?language=en-US", authorization: "Bearer first-token", method: "GET" },
      { path: "/3/movie/11?language=en-US", authorization: "Bearer second-token", method: "GET" },
      { path: "/3/movie/11?language=en-US", authorization: "Bearer first-token", method: "GET" },
    ]);
    for (const origin of [
      "https://evil.example",
      `${upstream.url.origin}/other`,
      `prefix${upstream.url.origin}`,
    ]) {
      await Promise.resolve(
        expect(
          Tmdb.request({ token: "token", origin }, "@get/3/movie/popular", { query: {} }),
        ).rejects.toThrow("Invalid media origin"),
      );
    }
    expect(requests).toHaveLength(3);
  } finally {
    await upstream.stop(true);
  }
});

test("TMDB permits its fixed live origin through a fail-closed HTTP fixture", async () => {
  const urls: string[] = [];
  const handlers = [
    http.get("https://api.themoviedb.org/3/movie/popular", ({ request }) => {
      if (
        request.url !== "https://api.themoviedb.org/3/movie/popular" ||
        request.headers.get("authorization") !== "Bearer fixture-token"
      )
        return;
      return HttpResponse.json({ results: [] });
    }),
  ];
  spyOn(globalThis, "fetch").mockImplementation(
    Object.assign(
      async (input: string | URL | Request, init?: RequestInit) => {
        const request =
          input instanceof Request ? new Request(input, init) : new Request(String(input), init);
        urls.push(request.url);
        const response = await getResponse(handlers, request);
        if (!response) throw new Error("Unmatched fixture request");
        return response;
      },
      { preconnect: realFetch.preconnect },
    ),
  );
  await Promise.resolve(
    expect(
      Tmdb.request(Object.freeze({ token: "fixture-token" }), "@get/3/movie/popular", {
        query: {},
      }),
    ).resolves.toEqual({ results: [] }),
  );
  expect(urls).toEqual(["https://api.themoviedb.org/3/movie/popular"]);
  await Promise.resolve(
    expect(
      Tmdb.request({ token: "unmatched-token" }, "@get/3/movie/popular", { query: {} }),
    ).rejects.toThrow("TMDB request failed"),
  );
  await Promise.resolve(
    expect(
      Tmdb.request({ token: "fixture-token" }, "@get/3/trending/movie/:time_window", {
        params: { time_window: "week" },
        query: {},
      }),
    ).rejects.toThrow("TMDB request failed"),
  );
  expect(urls).toEqual([
    "https://api.themoviedb.org/3/movie/popular",
    "https://api.themoviedb.org/3/movie/popular",
    "https://api.themoviedb.org/3/trending/movie/week",
  ]);
});

test("TMDB sanitizes malformed upstream failures and composes cancellation", async () => {
  let calls = 0;
  const upstream = Bun.serve({
    hostname: "127.0.0.1",
    port: 0,
    fetch() {
      calls += 1;
      return Response.json({ results: [{ vote_count: "private-upstream-canary" }] });
    },
  });
  try {
    const settings = Object.freeze({ token: "private-token-canary", origin: upstream.url.origin });
    await Promise.resolve(
      expect(Tmdb.request(settings, "@get/3/movie/popular", { query: {} })).rejects.toThrow(
        "TMDB request failed",
      ),
    );
    await Promise.resolve(
      expect(
        Tmdb.request(settings, "@get/3/movie/popular", { query: {}, signal: AbortSignal.abort() }),
      ).rejects.toThrow("TMDB request failed"),
    );
    expect(calls).toBe(1);
  } finally {
    await upstream.stop(true);
  }
});

test("TMDB recommendation execution requires synthetic policy and validates generated requests", async () => {
  const requests: string[] = [];
  const upstream = Bun.serve({
    hostname: "127.0.0.1",
    port: 0,
    fetch(request) {
      requests.push(request.url);
      return Response.json({ results: [{ id: 12 }], unrelated: true });
    },
  });
  try {
    const settings = {
      token: "synthetic-token",
      origin: upstream.url.origin,
      recommendations: { totalMs: 100, bodyMs: 50, maxBytes: 1024 },
    };
    const route = "@get/4/account/:account_object_id/movie/recommendations";
    expect(
      await invoke(settings, route, {
        params: { account_object_id: "synthetic-account" },
        query: {},
      }),
    ).toEqual({ results: [{ id: 12 }] });
    expect(requests).toEqual([
      `${upstream.url.origin}/4/account/synthetic-account/movie/recommendations?page=1&language=en-US`,
    ]);
    for (const [configuration, account, error] of [
      [
        { token: settings.token, origin: settings.origin },
        "synthetic-account",
        "Invalid TMDB request",
      ],
      [
        { ...settings, origin: "https://api.themoviedb.org" },
        "synthetic-account",
        "Invalid media origin",
      ],
      [settings, "live-account", "Invalid TMDB request"],
      [settings, "prefix-synthetic-account", "Invalid TMDB request"],
      [settings, "synthetic-account/other", "Invalid TMDB request"],
    ] as const) {
      await Promise.resolve(
        expect(
          invoke(configuration, route, { params: { account_object_id: account }, query: {} }),
        ).rejects.toThrow(error),
      );
    }
    await Promise.resolve(
      expect(
        invoke(settings, route, {
          params: { account_object_id: "synthetic-account" },
          query: { page: "invalid" },
        }),
      ).rejects.toThrow(),
    );
    expect(requests).toHaveLength(1);
  } finally {
    await upstream.stop(true);
  }
});

test("catalog reads retain their larger body allowance independently of recommendation bounds", async () => {
  const title = "a".repeat(20000);
  const upstream = Bun.serve({
    hostname: "127.0.0.1",
    port: 0,
    fetch: () => Response.json({ results: [{ id: 12, title }] }),
  });
  try {
    const settings = { token: "synthetic-token", origin: upstream.url.origin };
    await Promise.resolve(
      expect(Tmdb.request(settings, "@get/3/movie/popular", { query: {} })).resolves.toEqual({
        results: [{ id: 12, title }],
      }),
    );
    await Promise.resolve(
      expect(
        invoke(
          { ...settings, recommendations: { totalMs: 100, bodyMs: 50, maxBytes: 1024 } },
          "@get/4/account/:account_object_id/movie/recommendations",
          { params: { account_object_id: "synthetic-account" }, query: {} },
        ),
      ).rejects.toThrow("TMDB request failed"),
    );
  } finally {
    await upstream.stop(true);
  }
});

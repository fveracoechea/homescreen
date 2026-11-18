import { expect, test } from "bun:test";
import { QueryCache, QueryClient } from "@tanstack/preact-query";
import { http, HttpResponse } from "msw/http";
import { Movie } from "../movie/main";
import { MediaApi } from "./main";
import { movieFetch } from "../../development/movie-http";

const diagnostics: unknown[] = [];
const client = new QueryClient({
  queryCache: new QueryCache({
    onError: (error) => {
      diagnostics.push(error);
    },
  }),
});

test.each([401, 404, 429, 503])(
  "HTTP %i preserves status without exposing upstream diagnostics",
  async (status) => {
    diagnostics.length = 0;
    const source = Movie.create({
      api: MediaApi.create({
        fetch: movieFetch([
          http.get("https://api.themoviedb.org/3/movie/11", () =>
            HttpResponse.json(
              {
                status: 200,
                status_message: "secret-token raw upstream",
                response: "raw upstream",
              },
              { status, statusText: "secret-token" },
            ),
          ),
        ]),
      }),
    });
    try {
      const failure = await client
        .query(source.$.details({ id: 11 }))
        .catch((error: unknown) => error);
      expect(failure).toMatchObject({
        status,
        kind: "http",
        message: `Movie request failed (HTTP ${status})`,
      });
      expect(diagnostics).toHaveLength(1);
      expect(JSON.stringify(diagnostics)).not.toContain("secret-token");
      expect(String(diagnostics[0])).not.toContain("raw upstream");
      expect(diagnostics[0]).not.toHaveProperty("response");
      expect(diagnostics[0]).not.toHaveProperty("cause");
    } finally {
      client.clear();
    }
  },
);

test.each([
  {
    name: "malformed JSON success",
    response: () =>
      new HttpResponse("secret-token {broken", { headers: { "content-type": "application/json" } }),
    kind: "invalid_response",
    message: "Invalid movie response",
  },
  {
    name: "schema-invalid success",
    response: () => HttpResponse.json({ title: { unsafe: "secret-token" } }),
    kind: "invalid_response",
    message: "Invalid movie response",
  },
  {
    name: "malformed JSON error",
    response: () =>
      new HttpResponse("secret-token {broken", {
        status: 502,
        headers: { "content-type": "application/json" },
      }),
    kind: "http",
    message: "Movie request failed (HTTP 502)",
  },
  {
    name: "unknown error shape",
    response: () => HttpResponse.json(["secret-token"], { status: 500 }),
    kind: "http",
    message: "Movie request failed (HTTP 500)",
  },
])(
  "$name rejects without unchecked error fields in diagnostics",
  async ({ response, kind, message }) => {
    const source = Movie.create({
      api: MediaApi.create({
        fetch: movieFetch([http.get("https://api.themoviedb.org/3/movie/11", response)]),
      }),
    });
    try {
      const failure = await client
        .query(source.$.details({ id: 11 }))
        .catch((error: unknown) => error);
      expect(failure).toBeInstanceOf(Error);
      expect(failure).toMatchObject({ name: "MediaRequestError", kind });
      expect(failure).toHaveProperty("message", message);
      expect(String(failure)).not.toContain("secret-token");
      expect(JSON.stringify(failure)).not.toContain("secret-token");
    } finally {
      client.clear();
    }
  },
);

test("observable deliberate cancellation rejects safely without waiting for the mock response", async () => {
  let entered = () => {};
  let release = () => {};
  const started = new Promise<void>((resolve) => {
    entered = resolve;
  });
  const ready = new Promise<void>((resolve) => {
    release = resolve;
  });
  const controller = new AbortController();
  const api = MediaApi.create({
    fetch: movieFetch([
      http.get("https://api.themoviedb.org/3/movie/11", async () => {
        entered();
        await ready;
        return HttpResponse.json({ id: 11, title: "Star Wars" });
      }),
    ]),
  });
  const pending = api
    .movieDetails({ params: { movie_id: 11 }, query: {}, signal: controller.signal })
    .catch((error: unknown) => error);
  try {
    await started;
    controller.abort("secret-token abort reason");
    const outcome = await Promise.race([
      pending,
      new Promise<string>((resolve) => setTimeout(() => resolve("still pending"), 50)),
    ]);
    expect(outcome).toBeInstanceOf(Error);
    expect(outcome).toMatchObject({
      name: "AbortError",
      kind: "cancelled",
      message: "Movie request cancelled",
    });
    expect(JSON.stringify(outcome)).not.toContain("secret-token");
  } finally {
    release();
    await pending;
  }
});

test("an MSW network rejection remains a network failure, not HTTP status zero", async () => {
  const source = Movie.create({
    api: MediaApi.create({
      fetch: movieFetch([
        http.get("https://api.themoviedb.org/3/movie/11", () => HttpResponse.error()),
      ]),
    }),
  });
  try {
    const failure = await client
      .query(source.$.details({ id: 11 }))
      .catch((error: unknown) => error);
    expect(failure).toMatchObject({
      name: "MediaRequestError",
      kind: "network",
      message: "Movie request could not be completed",
    });
    expect(failure).not.toHaveProperty("status");
  } finally {
    client.clear();
  }
});

test("authentication failure rejects the movie read with safe status and diagnostics", async () => {
  let attempts = 0;
  const source = Movie.create({
    api: MediaApi.create({
      fetch: movieFetch([
        http.get("https://api.themoviedb.org/3/movie/11", () => {
          attempts++;
          return HttpResponse.json(
            { status_code: 7, status_message: "secret-token raw upstream payload", success: false },
            { status: 401, statusText: "secret-token" },
          );
        }),
      ]),
    }),
  });
  try {
    const failure = await client
      .query(source.$.details({ id: 11 }))
      .catch((error: unknown) => error);
    expect(failure).toBeInstanceOf(Error);
    expect(failure).toMatchObject({ name: "MediaRequestError", status: 401, kind: "http" });
    expect(String(failure)).not.toContain("secret-token");
    expect(JSON.stringify(failure)).not.toContain("raw upstream");
    expect(client.getQueryData(source.$.details({ id: 11 }).queryKey)).toBeUndefined();
    expect(attempts).toBe(1);
  } finally {
    client.clear();
  }
});

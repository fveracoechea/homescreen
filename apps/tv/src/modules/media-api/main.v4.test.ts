import { expect, test } from "bun:test";
import { http, HttpResponse } from "msw/http";
import { MediaApi, type UpdateListItems } from "./main";
import { movieFetch } from "../../development/movie-http";

test("v4 paths and bodies validate before HTTP, preserve optional fields and resolve current authorization", async () => {
  let updates = 0;
  const api = MediaApi.create({
    syntheticSession: {
      scope: "alice",
      accountObjectId: "v4-alice",
      accessToken: "synthetic-alice",
    },
    fetch: movieFetch([
      http.put("https://api.themoviedb.org/4/list/7/items", async ({ request }) => {
        updates++;
        expect(request.headers.get("authorization")).toBe("Bearer synthetic-alice");
        expect(await request.json()).toEqual({
          items: [{ media_id: 11, media_type: "movie", comment: "Loved it" }],
        });
        return HttpResponse.json({ success: true });
      }),
      http.get("https://api.themoviedb.org/4/account/v4-alice/movie/recommendations", () =>
        HttpResponse.json({}),
      ),
    ]),
  });
  const scope = api.session.getSnapshot();
  const result = await api.accountRecommendations({ scope, query: {} });
  expect(result).toEqual({});
  // @ts-expect-error Generated integer path validation also applies to untyped callers.
  expect(await api.clearList({ id: "7", scope }).catch((error: unknown) => error)).toMatchObject({
    name: "MediaRequestError",
  });
  // @ts-expect-error Generated body validation rejects a malformed comment before HTTP.
  const malformed: UpdateListItems = { items: [{ comment: 7 }] };
  expect(
    await api.updateListItems({ id: 7, scope, body: malformed }).catch((error: unknown) => error),
  ).toMatchObject({ name: "MediaRequestError" });
  expect(updates).toBe(0);
  expect(
    await api.updateListItems({
      id: 7,
      scope,
      body: { items: [{ media_id: 11, media_type: "movie", comment: "Loved it" }] },
    }),
  ).toEqual({ success: true });
  expect(updates).toBe(1);
  api.session.replace(null);
  expect(
    await api.accountRecommendations({ scope, query: {} }).catch((error: unknown) => error),
  ).toMatchObject({ message: "Mock account session is unavailable" });
  expect("deleteList" in api).toBe(false);
});

test("v4 response errors remain sanitized and destructive GET has zero transport retries", async () => {
  let reads = 0;
  let mode = "http";
  let clears = 0;
  const api = MediaApi.create({
    syntheticSession: {
      scope: "alice",
      accountObjectId: "v4-alice",
      accessToken: "synthetic-alice",
    },
    fetch: movieFetch([
      http.get("https://api.themoviedb.org/4/account/v4-alice/movie/recommendations", () => {
        reads++;
        if (mode === "http")
          return HttpResponse.json({ message: "unsafe synthetic-alice" }, { status: 401 });
        if (mode === "json")
          return new HttpResponse("{unsafe synthetic-alice", {
            headers: { "content-type": "application/json" },
          });
        if (mode === "schema") return HttpResponse.json({ results: [{ title: null }] });
        return HttpResponse.error();
      }),
      http.get("https://api.themoviedb.org/4/list/7/clear", () => {
        clears++;
        return HttpResponse.json({ message: "unsafe synthetic-alice" }, { status: 503 });
      }),
    ]),
  });
  const scope = api.session.getSnapshot();
  for (const failure of ["http", "json", "schema", "network"]) {
    mode = failure;
    const error: unknown = await api
      .accountRecommendations({ scope, query: {} })
      .catch((error: unknown) => error);
    expect(error).toMatchObject({
      name: "MediaRequestError",
      kind: failure === "http" ? "http" : failure === "network" ? "network" : "invalid_response",
    });
    expect(error instanceof Error && error.message.includes("synthetic-alice")).toBe(false);
  }
  expect(reads).toBe(4);
  expect(await api.clearList({ id: 7, scope }).catch((error: unknown) => error)).toMatchObject({
    kind: "http",
    status: 503,
  });
  expect(clears).toBe(1);
});

test("late v4 mutations cannot report completion after session replacement", async () => {
  const started = Promise.withResolvers<void>();
  const release = Promise.withResolvers<void>();
  const api = MediaApi.create({
    syntheticSession: {
      scope: "alice",
      accountObjectId: "v4-alice",
      accessToken: "synthetic-alice",
    },
    fetch: movieFetch([
      http.get("https://api.themoviedb.org/4/list/7/clear", async () => {
        started.resolve();
        await release.promise;
        return HttpResponse.json({ success: true, id: 7, items_deleted: 1 });
      }),
    ]),
  });
  const pending = api
    .clearList({ id: 7, scope: api.session.getSnapshot() })
    .catch((error: unknown) => error);
  await started.promise;
  api.session.replace({ scope: "bob", accountObjectId: "v4-bob", accessToken: "synthetic-bob" });
  release.resolve();
  expect(await pending).toMatchObject({ kind: "cancelled", name: "AbortError" });
});

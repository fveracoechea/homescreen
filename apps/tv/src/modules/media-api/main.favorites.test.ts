import { expect, test } from "bun:test";
import { getResponse } from "msw";
import { http, HttpResponse } from "msw/http";
import { MediaApi } from "./main";

test("a late HTTP response cannot escape its replaced session even when transport ignores cancellation", async () => {
  let deliver = () => {};
  let started = () => {};
  const pending = new Promise<void>((resolve) => {
    deliver = resolve;
  });
  const entered = new Promise<void>((resolve) => {
    started = resolve;
  });
  const handlers = [
    http.get("https://api.themoviedb.org/4/account/:id/movie/favorites", async () => {
      started();
      await pending;
      return HttpResponse.json({ results: [{ title: "Old private movie" }] });
    }),
  ];
  const api = MediaApi.create({
    syntheticSession: { scope: "old", accountObjectId: "mock-old", accessToken: "synthetic-old" },
    async fetch(url, init) {
      const response = await getResponse(handlers, new Request(url, init));
      if (!response) throw new Error("Unmatched mock request");
      return response;
    },
  });
  const old = api
    .accountFavoriteMovies({ query: {}, scope: api.session.getSnapshot() })
    .catch((error: unknown) => error);
  const reached = await Promise.race([entered.then(() => true), Bun.sleep(100).then(() => false)]);
  expect(reached).toBe(true);
  api.session.replace({ scope: "new", accountObjectId: "mock-new", accessToken: "synthetic-new" });
  deliver();
  expect(await old).toMatchObject({ name: "AbortError", kind: "cancelled" });
});

test("favorites execute the generated request contract using only the current synthetic session", async () => {
  const requests: Request[] = [];
  const handlers = [
    http.get("https://api.themoviedb.org/4/account/:id/movie/favorites", ({ request }) => {
      requests.push(request);
      return HttpResponse.json({ results: [{ title: "Current favorite" }] });
    }),
  ];
  const api = MediaApi.create({
    syntheticSession: {
      scope: "current",
      accountObjectId: "mock-current",
      accessToken: "synthetic-current",
    },
    async fetch(url, init) {
      const response = await getResponse(handlers, new Request(url, init));
      if (!response) throw new Error("Unmatched mock request");
      return response;
    },
  });
  const query = api.normalizeFavorites({});
  expect(query).toEqual({ page: 1, language: "en-US", sort_by: "created_at.asc" });
  const result = await api
    .accountFavoriteMovies({ query, scope: api.session.getSnapshot() })
    .catch((error: unknown) => error);
  expect(result).toEqual({ results: [{ title: "Current favorite" }] });
  expect(requests).toHaveLength(1);
  expect(requests[0]?.url).toBe(
    "https://api.themoviedb.org/4/account/mock-current/movie/favorites?page=1&language=en-US&sort_by=created_at.asc",
  );
  expect(requests[0]?.headers.get("authorization")).toBe("Bearer synthetic-current");
  expect(() => api.normalizeFavorites({ page: 1.5 })).toThrow();
  const scope = api.session.getSnapshot();
  api.session.replace(null);
  expect(api.session.isSignedIn()).toBe(false);
  expect(api.session.getSnapshot()).not.toBe(scope);
  expect(
    await api.accountFavoriteMovies({ query, scope }).catch((error: unknown) => error),
  ).toMatchObject({ message: "Mock account session is unavailable" });
  expect(requests).toHaveLength(1);
  expect(() =>
    api.session.replace({
      scope: "bad",
      accountObjectId: "mock-bad",
      accessToken: "not-synthetic",
    }),
  ).toThrow();
  expect(api.session.isSignedIn()).toBe(false);
});

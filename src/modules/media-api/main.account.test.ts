import { expect, test } from "bun:test";
import { http, HttpResponse } from "msw/http";
import { MediaApi } from "./main";
import { movieFetch } from "../../development/movie-http";

test("account reads resolve numeric v3 identity without converting the v4 identity", async () => {
  const captured: Request[] = [];
  const api = MediaApi.create({
    syntheticSession: {
      scope: "alice",
      accountObjectId: "not-a-number",
      accountId: 548,
      accessToken: "synthetic-alice",
    },
    fetch: movieFetch([
      http.get("https://api.themoviedb.org/3/account/548", ({ request }) => {
        captured.push(request);
        return HttpResponse.json({ id: 548, username: "alice" });
      }),
    ]),
  });
  expect(await api.accountDetails({ scope: api.session.getSnapshot() })).toEqual({
    id: 548,
    username: "alice",
  });
  expect(captured[0]?.headers.get("authorization")).toBe("Bearer synthetic-alice");
  expect(captured[0]?.url).toBe("https://api.themoviedb.org/3/account/548");
  api.session.replace({
    scope: "v4-only",
    accountObjectId: "548",
    accessToken: "synthetic-v4-only",
  });
  expect(
    await api.accountDetails({ scope: api.session.getSnapshot() }).catch((error: unknown) => error),
  ).toMatchObject({ message: "Mock v3 account session is unavailable" });
  expect(captured).toHaveLength(1);
  expect(
    await api
      .addAccountFavorite({ scope: api.session.getSnapshot(), body: { favorite: true } })
      .catch((error: unknown) => error),
  ).toMatchObject({ message: "Mock v3 account session is unavailable" });
  api.session.replace({
    scope: "alice",
    accountObjectId: "v4-alice",
    accountId: 548,
    accessToken: "synthetic-alice",
  });
  expect(
    await api.accountDetails({ scope: "obsolete" }).catch((error: unknown) => error),
  ).toMatchObject({ message: "Mock v3 account session is unavailable" });
  expect(
    await api
      .addAccountFavorite({ scope: "obsolete", body: { favorite: true } })
      .catch((error: unknown) => error),
  ).toMatchObject({ message: "Mock v3 account session is unavailable" });
  expect(captured).toHaveLength(1);
});

test("explicit account writes validate body shapes and keep optional bodies and authorization transport-owned", async () => {
  const bodies: string[] = [];
  const api = MediaApi.create({
    syntheticSession: {
      scope: "alice",
      accountObjectId: "v4-alice",
      accountId: 548,
      accessToken: "synthetic-alice",
    },
    fetch: movieFetch([
      http.post("https://api.themoviedb.org/3/account/548/favorite", async ({ request }) => {
        expect(request.headers.get("authorization")).toBe("Bearer synthetic-alice");
        expect(new URL(request.url).search).toBe("");
        bodies.push(await request.text());
        return HttpResponse.json({ status_code: 1 });
      }),
    ]),
  });
  const scope = api.session.getSnapshot();
  expect(
    await api.addAccountFavorite({
      scope,
      body: { media_type: "movie", media_id: 11, favorite: true },
    }),
  ).toEqual({ status_code: 1 });
  expect(await api.addAccountFavorite({ scope, body: undefined })).toEqual({ status_code: 1 });
  expect(bodies).toEqual(['{"media_type":"movie","media_id":11,"favorite":true}', ""]);
  const invalid: unknown = {
    media_id: "11",
    favorite: "true",
    RAW_BODY: "{}",
    authorization: "other",
  };
  expect(
    // @ts-expect-error Exercise runtime boundary rejection independently of static caller types.
    await api.addAccountFavorite({ scope, body: invalid }).catch((error: unknown) => error),
  ).toMatchObject({ kind: "invalid_response" });
  expect(bodies).toHaveLength(2);
});

test("metadata consumers validate required paths, parameterless arrays and fail closed on unmatched requests", async () => {
  const paths: string[] = [];
  const api = MediaApi.create({
    fetch: movieFetch([
      http.get("https://api.themoviedb.org/3/configuration/languages", () =>
        HttpResponse.json([{ iso_639_1: "en", name: "English" }]),
      ),
      http.get("https://api.themoviedb.org/3/keyword/:id", ({ request }) => {
        paths.push(request.url);
        return HttpResponse.json({ id: 1701, name: "hero" });
      }),
    ]),
  });
  expect(await api.configurationLanguages({})).toEqual([{ iso_639_1: "en", name: "English" }]);
  expect(await api.keywordDetails({ params: { keyword_id: 1701 } })).toEqual({
    id: 1701,
    name: "hero",
  });
  // @ts-expect-error Missing required paths must fail before HTTP in JavaScript too.
  expect(await api.keywordDetails({ params: {} }).catch((error: unknown) => error)).toMatchObject({
    kind: "invalid_response",
  });
  expect(paths).toHaveLength(1);
  const unmatched = MediaApi.create({ fetch: movieFetch([]) });
  expect(await unmatched.configurationLanguages({}).catch((error: unknown) => error)).toMatchObject(
    { kind: "network" },
  );
  expect("authenticationCreateRequestToken" in api).toBe(false);
  expect("listClear" in api).toBe(false);
});

test.each([
  [401, "http"],
  [404, "http"],
  [429, "http"],
  [503, "http"],
])("account HTTP %i failures retain status without untrusted payloads", async (status, kind) => {
  const api = MediaApi.create({
    syntheticSession: {
      scope: "alice",
      accountObjectId: "v4-alice",
      accountId: 548,
      accessToken: "synthetic-alice",
    },
    fetch: movieFetch([
      http.get("https://api.themoviedb.org/3/account/548", () =>
        HttpResponse.json(
          { message: "synthetic-alice upstream private", success: "not-boolean" },
          { status },
        ),
      ),
    ]),
  });
  const error: unknown = await api
    .accountDetails({ scope: api.session.getSnapshot() })
    .catch((error: unknown) => error);
  expect(error).toMatchObject({ name: "MediaRequestError", kind, status });
  expect(JSON.stringify(error)).not.toContain("synthetic-alice");
  if (error instanceof Error) expect(error.message).not.toContain("private");
});

test.each(["malformed-json", "invalid-schema", "network"])(
  "account %s successes do not bypass validation",
  async (kind) => {
    const api = MediaApi.create({
      syntheticSession: {
        scope: "alice",
        accountObjectId: "v4-alice",
        accountId: 548,
        accessToken: "synthetic-alice",
      },
      fetch: movieFetch([
        http.get("https://api.themoviedb.org/3/account/548", () => {
          if (kind === "network") return HttpResponse.error();
          if (kind === "malformed-json")
            return new HttpResponse("{bad", { headers: { "content-type": "application/json" } });
          return HttpResponse.json({ username: 42 });
        }),
      ]),
    });
    expect(
      await api
        .accountDetails({ scope: api.session.getSnapshot() })
        .catch((error: unknown) => error),
    ).toMatchObject({ kind: kind === "network" ? "network" : "invalid_response" });
  },
);

test("account transport rejects late reads and writes from an obsolete session and honors cancellation", async () => {
  const started = Promise.withResolvers<void>();
  const release = Promise.withResolvers<void>();
  const api = MediaApi.create({
    syntheticSession: {
      scope: "alice",
      accountObjectId: "v4-alice",
      accountId: 548,
      accessToken: "synthetic-alice",
    },
    fetch: movieFetch([
      http.get("https://api.themoviedb.org/3/account/548", async () => {
        started.resolve();
        await release.promise;
        return HttpResponse.json({ username: "Alice" });
      }),
      http.post("https://api.themoviedb.org/3/account/548/favorite", async () => {
        await release.promise;
        return HttpResponse.json({ status_code: 1 });
      }),
    ]),
  });
  const scope = api.session.getSnapshot();
  const read = api.accountDetails({ scope }).catch((error: unknown) => error);
  const write = api
    .addAccountFavorite({ scope, body: { media_type: "movie", media_id: 11, favorite: true } })
    .catch((error: unknown) => error);
  await started.promise;
  api.session.replace({
    scope: "alice",
    accountObjectId: "v4-alice",
    accountId: 548,
    accessToken: "synthetic-rotated",
  });
  release.resolve();
  expect(await read).toMatchObject({ name: "AbortError", kind: "cancelled" });
  expect(await write).toMatchObject({ name: "AbortError", kind: "cancelled" });
  const controller = new AbortController();
  controller.abort();
  expect(
    await api
      .accountDetails({ scope: api.session.getSnapshot(), signal: controller.signal })
      .catch((error: unknown) => error),
  ).toMatchObject({ name: "AbortError", kind: "cancelled" });
});

test("account reads reject aborted results even when the injected HTTP handler completes late", async () => {
  const started = Promise.withResolvers<void>();
  const release = Promise.withResolvers<void>();
  const controller = new AbortController();
  const api = MediaApi.create({
    syntheticSession: {
      scope: "alice",
      accountObjectId: "v4-alice",
      accountId: 548,
      accessToken: "synthetic-alice",
    },
    fetch: movieFetch([
      http.get("https://api.themoviedb.org/3/account/548", async () => {
        started.resolve();
        await release.promise;
        return HttpResponse.json({ username: "Alice" });
      }),
    ]),
  });
  const pending = api
    .accountDetails({ scope: api.session.getSnapshot(), signal: controller.signal })
    .catch((error: unknown) => error);
  await started.promise;
  controller.abort();
  release.resolve();
  expect(await pending).toMatchObject({ name: "AbortError", kind: "cancelled" });
});

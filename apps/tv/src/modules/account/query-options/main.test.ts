import { expect, test } from "bun:test";
import { QueryClient, QueryObserver } from "@tanstack/preact-query";
import { http, HttpResponse } from "msw/http";
import { Account } from "../main";
import { Movie } from "../../movie/main";
import { MediaApi } from "../../media-api/main";
import { movieFetch } from "../../../development/movie-http";

const client = new QueryClient({ defaultOptions: { mutations: { retry: 5 } } });

test("favorite writes are explicit, refresh current favorites, and never automatically retry failed writes", async () => {
  let writes = 0;
  let favoriteReads = 0;
  let reject = false;
  const api = MediaApi.create({
    syntheticSession: {
      scope: "alice",
      accountObjectId: "v4-alice",
      accountId: 548,
      accessToken: "synthetic-alice",
    },
    fetch: movieFetch([
      http.get("https://api.themoviedb.org/3/account/548", () =>
        HttpResponse.json({ username: "Alice" }),
      ),
      http.get("https://api.themoviedb.org/4/account/v4-alice/movie/favorites", () => {
        favoriteReads++;
        return HttpResponse.json({ results: [{ title: writes ? "Star Wars" : "Saved favorite" }] });
      }),
      http.post("https://api.themoviedb.org/3/account/548/favorite", async ({ request }) => {
        writes++;
        expect(await request.json()).toEqual({ favorite: true, media_id: 11, media_type: "movie" });
        return HttpResponse.json({ status_code: 1 }, { status: reject ? 503 : 200 });
      }),
    ]),
  });
  const account = Account.create({ api });
  const movie = Movie.create({ api });
  try {
    const read = movie.$.favorites({});
    expect((await client.query(read)).results?.[0]?.title).toBe("Saved favorite");
    await client.query(account.$.details({}));
    await client.prefetchQuery(account.$.details({}));
    const options = account.addFavorite({ media_id: 11, media_type: "movie" });
    expect(writes).toBe(0);
    expect("addFavorite" in account.$).toBe(false);
    await client.getMutationCache().build(client, options).execute({ favorite: true });
    expect(writes).toBe(1);
    expect((await client.query(read)).results?.[0]?.title).toBe("Star Wars");
    expect(favoriteReads).toBe(2);
    reject = true;
    expect(
      await client
        .getMutationCache()
        .build(client, options)
        .execute({ favorite: true })
        .catch((error: unknown) => error),
    ).toMatchObject({ kind: "http", status: 503 });
    expect(writes).toBe(2);
    expect(client.getQueryData(read.queryKey)?.results?.[0]?.title).toBe("Star Wars");
    expect(favoriteReads).toBe(2);
    expect(
      await client
        .getMutationCache()
        .build(client, account.addFavorite({ media_type: "movie" }))
        .execute({ favorite: true })
        .catch((error: unknown) => error),
    ).toMatchObject({ message: "Choose a movie or TV identifier and favorite value" });
    expect(writes).toBe(2);
    api.session.replace({
      scope: "bob",
      accountObjectId: "v4-bob",
      accountId: 900,
      accessToken: "synthetic-bob",
    });
    expect(
      await client
        .getMutationCache()
        .build(client, options)
        .execute({ favorite: true })
        .catch((error: unknown) => error),
    ).toMatchObject({ message: "Mock v3 account session is unavailable" });
    expect(writes).toBe(2);
  } finally {
    account.dispose();
    movie.dispose();
    client.clear();
  }
});

test("private account options share selected data, cancel old work and remove stale results on replacement and disposal", async () => {
  const started = Promise.withResolvers<void>();
  const release = Promise.withResolvers<void>();
  let captured: AbortSignal | undefined;
  const api = MediaApi.create({
    syntheticSession: {
      scope: "alice",
      accountObjectId: "v4-alice",
      accountId: 548,
      accessToken: "synthetic-alice",
    },
    fetch: movieFetch([
      http.get("https://api.themoviedb.org/3/account/:id", async ({ params, request }) => {
        if (params.id === "548") {
          captured = request.signal;
          started.resolve();
          await release.promise;
        }
        return HttpResponse.json({ username: params.id === "548" ? "Alice" : "Bob" });
      }),
    ]),
  });
  const source = Account.create({ api });
  try {
    const old = source.$.details({});
    expect(old.queryKey.slice(0, 3)).toEqual(["media", "v3", "account-details"]);
    const pending = client.query(old).catch((error: unknown) => error);
    await started.promise;
    api.session.replace({
      scope: "bob",
      accountObjectId: "v4-bob",
      accountId: 900,
      accessToken: "synthetic-bob",
    });
    expect(captured?.aborted).toBe(true);
    release.resolve();
    await pending;
    expect(client.getQueryData(old.queryKey)).toBeUndefined();
    const current = source.$.details({});
    expect((await client.query(current)).username).toBe("Bob");
    const observer = new QueryObserver(
      client,
      source.$.details({ select: Account.selectors.username }),
    );
    expect(observer.getCurrentResult().data).toBe("Bob");
    expect(source.$.details({ select: Account.selectors.username }).queryKey).toEqual(
      current.queryKey,
    );
    source.dispose();
    expect(client.getQueryData(current.queryKey)).toBeUndefined();
  } finally {
    release.resolve();
    source.dispose();
    client.clear();
  }
});

test("favorite feature policy rejects invalid choices and unconfirmed success without reporting completion", async () => {
  let writes = 0;
  const api = MediaApi.create({
    syntheticSession: {
      scope: "alice",
      accountObjectId: "v4-alice",
      accountId: 548,
      accessToken: "synthetic-alice",
    },
    fetch: movieFetch([
      http.post("https://api.themoviedb.org/3/account/548/favorite", () => {
        writes++;
        return HttpResponse.json({});
      }),
    ]),
  });
  const source = Account.create({ api });
  try {
    for (const input of [
      { media_id: 0, media_type: "movie" },
      { media_id: 1.2, media_type: "movie" },
      { media_id: 11, media_type: "invalid" },
      { media_id: 11 },
    ]) {
      expect(
        await client
          .getMutationCache()
          .build(client, source.addFavorite(input))
          .execute({ favorite: true })
          .catch((error: unknown) => error),
      ).toMatchObject({ message: "Choose a movie or TV identifier and favorite value" });
    }
    expect(writes).toBe(0);
    expect(
      await client
        .getMutationCache()
        .build(client, source.addFavorite({ media_id: 11, media_type: "tv" }))
        .execute({})
        .catch((error: unknown) => error),
    ).toMatchObject({ message: "Choose a movie or TV identifier and favorite value" });
    expect(writes).toBe(0);
    expect(
      await client
        .getMutationCache()
        .build(client, source.addFavorite({ media_id: 11, media_type: "tv" }))
        .execute({ favorite: false })
        .catch((error: unknown) => error),
    ).toMatchObject({ message: "Favorite update was not confirmed" });
    expect(writes).toBe(1);
  } finally {
    source.dispose();
    client.clear();
  }
});

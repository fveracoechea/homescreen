import { expect, test } from "bun:test";
import { QueryClient, QueryObserver } from "@tanstack/preact-query";
import { http, HttpResponse } from "msw";
import { movieFetch } from "../../../development/movie-http";
import { MediaApi } from "../../media-api/main";
import { Movie } from "../main";

const sharedClient = new QueryClient();
const replacementClient = new QueryClient();
const pagesClient = new QueryClient();

test("unconfigured public favorites still identify effective inputs before any read", () => {
  const defaults = Movie.$.favorites({});
  expect(defaults.queryKey).toEqual(
    Movie.$.favorites({ page: 1, language: "en-US", sort: "created_at.asc" }).queryKey,
  );
  expect(Movie.$.favorites({ page: 2 }).queryKey).not.toEqual(defaults.queryKey);
  expect(Movie.$.favorites({ sort: "created_at.desc" }).queryKey).not.toEqual(defaults.queryKey);
  expect(Movie.$.favorites({ language: "fr-FR" }).queryKey).not.toEqual(defaults.queryKey);
});

test("pages, sort and language distinguish effective requests while optional wire fields remain absent", async () => {
  const urls: string[] = [];
  const api = MediaApi.create({
    syntheticSession: {
      scope: "alice",
      accountObjectId: "mock-alice",
      accessToken: "synthetic-alice",
    },
    fetch: movieFetch([
      http.get("https://api.themoviedb.org/4/account/:id/movie/favorites", ({ request }) => {
        const url = new URL(request.url);
        urls.push(url.href);
        return HttpResponse.json(
          url.searchParams.get("page") === "3"
            ? {}
            : { results: [{ title: `Page ${url.searchParams.get("page")}` }] },
        );
      }),
    ]),
  });
  const source = Movie.create({ api });
  try {
    const one = source.$.favorites({});
    const two = source.$.favorites({ page: 2, sort: "created_at.desc", language: "fr-FR" });
    expect(two.queryKey).not.toEqual(one.queryKey);
    expect(source.$.favorites({ sort: "created_at.desc" }).queryKey).not.toEqual(one.queryKey);
    expect(source.$.favorites({ language: "fr-FR" }).queryKey).not.toEqual(one.queryKey);
    expect((await pagesClient.query(one)).results?.[0]?.title).toBe("Page 1");
    expect((await pagesClient.query(two)).results?.[0]?.title).toBe("Page 2");
    expect(await pagesClient.query(source.$.favorites({ page: 3 }))).toEqual({});
    expect(urls[1]).toBe(
      "https://api.themoviedb.org/4/account/mock-alice/movie/favorites?page=2&language=fr-FR&sort_by=created_at.desc",
    );
  } finally {
    source.dispose();
    pagesClient.clear();
  }
});

test("favorites normalize defaults and share validated cache across selected observers", async () => {
  const requests: Request[] = [];
  const api = MediaApi.create({
    syntheticSession: {
      scope: "alice",
      accountObjectId: "mock-alice",
      accessToken: "synthetic-alice",
    },
    fetch: movieFetch([
      http.get("https://api.themoviedb.org/4/account/:id/movie/favorites", ({ request }) => {
        requests.push(request);
        return HttpResponse.json({ page: 1, results: [{ id: 11, title: "First page" }] });
      }),
    ]),
  });
  const source = Movie.create({ api });
  const client = sharedClient;
  try {
    const raw = source.$.favorites({});
    const selected = source.$.favorites({
      page: 1,
      sort: "created_at.asc",
      language: "en-US",
      select: Movie.selectors.favoriteTitles,
    });
    expect(raw.queryKey).toEqual(selected.queryKey);
    await client.query(raw);
    const observer = new QueryObserver(client, selected);
    const unsubscribe = observer.subscribe(() => {});
    expect(observer.getCurrentResult().data).toEqual(["First page"]);
    unsubscribe();
    expect(client.getQueryData(raw.queryKey)).toEqual({
      page: 1,
      results: [{ id: 11, title: "First page" }],
    });
    expect(requests).toHaveLength(1);
    const request = requests[0];
    expect(request?.url).toBe(
      "https://api.themoviedb.org/4/account/mock-alice/movie/favorites?page=1&language=en-US&sort_by=created_at.asc",
    );
    expect(request?.headers.get("authorization")).toBe("Bearer synthetic-alice");
    expect(JSON.stringify(raw.queryKey)).not.toContain("synthetic-alice");
    expect(JSON.stringify(raw.queryKey)).not.toContain("mock-alice");
  } finally {
    source.dispose();
    client.clear();
  }
});

test("replacement removes private cache, cancels pending reads and rejects obsolete options after logout", async () => {
  let deliver = () => {};
  let started = () => {};
  const pending = new Promise<void>((resolve) => {
    deliver = resolve;
  });
  const entered = new Promise<void>((resolve) => {
    started = resolve;
  });
  const paths: string[] = [];
  const api = MediaApi.create({
    syntheticSession: {
      scope: "same-label",
      accountObjectId: "mock-alice",
      accessToken: "synthetic-alice",
    },
    fetch: movieFetch([
      http.get(
        "https://api.themoviedb.org/4/account/:id/movie/favorites",
        async ({ request, params }) => {
          paths.push(new URL(request.url).pathname);
          if (params.id === "mock-alice" && new URL(request.url).searchParams.get("page") === "2") {
            started();
            await pending;
          }
          return HttpResponse.json({
            results: [{ title: params.id === "mock-alice" ? "Alice private" : "Bob private" }],
          });
        },
      ),
    ]),
  });
  const source = Movie.create({ api });
  const client = replacementClient;
  try {
    const old = source.$.favorites({});
    replacementClient.setQueryData(source.$.details({ id: 11 }).queryKey, {
      title: "Public movie details",
    });
    await client.query(old);
    const lateOptions = source.$.favorites({ page: 2 });
    const late = client.query(lateOptions).catch(() => undefined);
    await entered;
    const oldObserver = new QueryObserver(client, old);
    const stop = oldObserver.subscribe(() => {});
    api.session.replace({
      scope: "same-label",
      accountObjectId: "mock-bob",
      accessToken: "synthetic-bob",
    });
    expect(client.getQueryData(old.queryKey)).toBeUndefined();
    expect(client.getQueryData(source.$.details({ id: 11 }).queryKey)).toEqual({
      title: "Public movie details",
    });
    const next = source.$.favorites({});
    oldObserver.setOptions(next);
    expect(oldObserver.getCurrentResult().data).toBeUndefined();
    expect(next.queryKey).not.toEqual(old.queryKey);
    deliver();
    await late;
    const result = await client.query(next);
    expect(result.results?.[0]?.title).toBe("Bob private");
    expect(client.getQueryData(lateOptions.queryKey)).toBeUndefined();
    api.session.replace(null);
    expect(client.getQueryData(next.queryKey)).toBeUndefined();
    const loggedOut = await client.query(source.$.favorites({})).catch((error: unknown) => error);
    expect(loggedOut).toMatchObject({ message: "Mock account session is unavailable" });
    const obsolete = await client.query(old).catch((error: unknown) => error);
    expect(obsolete).toMatchObject({ message: "Mock account session is unavailable" });
    expect(paths).toHaveLength(3);
    stop();
  } finally {
    deliver();
    source.dispose();
    client.clear();
  }
});

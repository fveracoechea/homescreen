import { expect, test } from "bun:test";
import { QueryClient, QueryObserver } from "@tanstack/preact-query";
import { http, HttpResponse } from "msw/http";
import { Lists } from "../main";
import { MediaApi } from "../../media-api/main";
import { movieFetch } from "../../../development/movie-http";
const client = new QueryClient({ defaultOptions: { mutations: { retry: 3 } } });

test("replacement cancels and removes an old-scope pending list read", async () => {
  let deliver = () => {};
  const gate = new Promise<void>((resolve) => {
    deliver = resolve;
  });
  let started = () => {};
  const ready = new Promise<void>((resolve) => {
    started = resolve;
  });
  const api = MediaApi.create({
    syntheticSession: {
      scope: "alice",
      accountObjectId: "mock-alice",
      accessToken: "synthetic-alice",
    },
    fetch: movieFetch([
      http.get("https://api.themoviedb.org/4/list/7", async ({ request }) => {
        if (request.headers.get("authorization") === "Bearer synthetic-alice") {
          started();
          await gate;
          return HttpResponse.json({ name: "Alice list" });
        }
        return HttpResponse.json({ name: "Bob list" });
      }),
    ]),
  });
  const source = Lists.create({ api });
  try {
    const old = source.$.details({ id: 7 });
    const pending = client.query(old).catch((error: unknown) => error);
    await ready;
    api.session.replace({
      scope: "bob",
      accountObjectId: "mock-bob",
      accessToken: "synthetic-bob",
    });
    expect(client.getQueryState(old.queryKey)).toBeUndefined();
    expect((await client.query(source.$.details({ id: 7 }))).name).toBe("Bob list");
    deliver();
    await pending;
    expect(client.getQueryState(old.queryKey)).toBeUndefined();
    expect(client.getQueryData(source.$.details({ id: 7 }).queryKey)?.name).toBe("Bob list");
  } finally {
    deliver();
    source.dispose();
    client.clear();
  }
});

test("replacement clears private list reads and rejects old-scope pending writes", async () => {
  let deliver = () => {};
  const gate = new Promise<void>((resolve) => {
    deliver = resolve;
  });
  let started = () => {};
  const ready = new Promise<void>((resolve) => {
    started = resolve;
  });
  const api = MediaApi.create({
    syntheticSession: {
      scope: "alice",
      accountObjectId: "mock-alice",
      accessToken: "synthetic-alice",
    },
    fetch: movieFetch([
      http.get("https://api.themoviedb.org/4/list/7", ({ request }) =>
        HttpResponse.json({
          name:
            request.headers.get("authorization") === "Bearer synthetic-alice"
              ? "Alice list"
              : "Bob list",
        }),
      ),
      http.post("https://api.themoviedb.org/4/list/7/items", async () => {
        started();
        await gate;
        return HttpResponse.json({
          success: true,
          results: [{ media_type: "movie", media_id: 11, success: true }],
        });
      }),
    ]),
  });
  const source = Lists.create({ api });
  try {
    const old = source.$.details({ id: 7 });
    expect((await client.query(old)).name).toBe("Alice list");
    const mutation = client.getMutationCache().build(client, source.addItems({ id: 7 }));
    const pending = mutation
      .execute({ items: [{ media_type: "movie", media_id: 11 }] })
      .catch((error: unknown) => error);
    await ready;
    api.session.replace({
      scope: "bob",
      accountObjectId: "mock-bob",
      accessToken: "synthetic-bob",
    });
    expect(client.getQueryData(old.queryKey)).toBeUndefined();
    expect((await client.query(source.$.details({ id: 7 }))).name).toBe("Bob list");
    deliver();
    expect(await pending).toMatchObject({ name: "AbortError", kind: "cancelled" });
    expect(client.getQueryState(source.$.details({ id: 7 }).queryKey)?.isInvalidated).toBe(false);
    api.session.replace(null);
    expect(client.getQueryData(source.$.details({ id: 7 }).queryKey)).toBeUndefined();
    expect(
      await client.query(source.$.details({ id: 7 })).catch((error: unknown) => error),
    ).toEqual(new Error("Mock account session is unavailable"));
    expect(await client.query(old).catch((error: unknown) => error)).toEqual(
      new Error("Mock account session is unavailable"),
    );
  } finally {
    deliver();
    source.dispose();
    client.clear();
  }
});

test("invalid bodies fail before HTTP and the ordinary source remains remote-free", async () => {
  const api = MediaApi.create({
    syntheticSession: {
      scope: "alice",
      accountObjectId: "mock-alice",
      accessToken: "synthetic-alice",
    },
    fetch: async () => {
      throw new Error("Unexpected HTTP execution");
    },
  });
  const source = Lists.create({ api });
  try {
    for (const body of [undefined, {}, { items: [] }, { items: [{ media_id: 11 }] }])
      expect(
        await client
          .getMutationCache()
          .build(client, source.addItems({ id: 7 }))
          .execute(body)
          .catch((error: unknown) => error),
      ).toBeInstanceOf(Error);
    expect(await client.query(Lists.$.details({ id: 7 })).catch((error: unknown) => error)).toEqual(
      new Error("Lists data source is unconfigured"),
    );
    expect(
      await client
        .getMutationCache()
        .build(client, Lists.addItems({ id: 7 }))
        .execute({ items: [{ media_type: "movie", media_id: 11 }] })
        .catch((error: unknown) => error),
    ).toEqual(new Error("Lists data source is unconfigured"));
  } finally {
    source.dispose();
    client.clear();
  }
});

test("list readers share normalized validated data and inferred selected views", async () => {
  const requests: string[] = [];
  const source = Lists.create({
    api: MediaApi.create({
      syntheticSession: {
        scope: "alice",
        accountObjectId: "mock-alice",
        accessToken: "synthetic-alice",
      },
      fetch: movieFetch([
        http.get("https://api.themoviedb.org/4/list/:id", ({ request }) => {
          requests.push(request.url);
          expect(request.headers.get("authorization")).toBe("Bearer synthetic-alice");
          return HttpResponse.json({ id: 7, results: [{ id: 11, title: "Star Wars" }] });
        }),
      ]),
    }),
  });
  try {
    const read = source.$.details({ id: 7 });
    expect(await client.query(read)).toEqual({ id: 7, results: [{ id: 11, title: "Star Wars" }] });
    await client.query(source.$.details({ id: 7, page: 1, language: "en-US" }));
    const selected = new QueryObserver(
      client,
      source.$.details({ id: 7, select: Lists.selectors.titles }),
    );
    expect(selected.getCurrentResult().data).toEqual(["Star Wars"]);
    expect(requests).toEqual(["https://api.themoviedb.org/4/list/7?language=en-US&page=1"]);
    expect(read.queryKey).toContain("v4");
    expect(JSON.stringify(read.queryKey)).not.toContain("synthetic-alice");
    expect(source.$.details({ id: 8 }).queryKey).not.toEqual(read.queryKey);
    expect(source.$.details({ id: 7, page: 2 }).queryKey).not.toEqual(read.queryKey);
    expect(source.$.details({ id: 7, language: "fr-FR" }).queryKey).not.toEqual(read.queryKey);
  } finally {
    source.dispose();
    client.clear();
  }
});

test.each([
  [
    "HTTP rejection",
    () => HttpResponse.json({ status_message: "unsafe synthetic-alice" }, { status: 401 }),
  ],
  ["network rejection", () => HttpResponse.error()],
  ["malformed JSON", () => new HttpResponse("{")],
  ["invalid success", () => HttpResponse.json({ success: "yes" })],
  ["missing acknowledgement", () => HttpResponse.json({})],
  [
    "rejected item",
    () =>
      HttpResponse.json({
        success: true,
        results: [{ media_type: "movie", media_id: 11, success: false }],
      }),
  ],
  ["missing item", () => HttpResponse.json({ success: true, results: [] })],
  [
    "wrong item",
    () =>
      HttpResponse.json({
        success: true,
        results: [{ media_type: "movie", media_id: 12, success: true }],
      }),
  ],
])("%s preserves the last valid list without completion or replay", async (_name, response) => {
  let writes = 0;
  const source = Lists.create({
    api: MediaApi.create({
      syntheticSession: {
        scope: "alice",
        accountObjectId: "mock-alice",
        accessToken: "synthetic-alice",
      },
      fetch: movieFetch([
        http.get("https://api.themoviedb.org/4/list/7", () =>
          HttpResponse.json({ results: [{ title: "Saved movie" }] }),
        ),
        http.post("https://api.themoviedb.org/4/list/7/items", () => {
          writes++;
          return response();
        }),
      ]),
    }),
  });
  try {
    const read = source.$.details({ id: 7 });
    const saved = await client.query(read);
    const mutation = client.getMutationCache().build(client, source.addItems({ id: 7 }));
    const error: unknown = await mutation
      .execute({ items: [{ media_type: "movie", media_id: 11 }] })
      .catch((failure: unknown) => failure);
    expect(error).toBeInstanceOf(Error);
    expect(String(error)).not.toContain("synthetic-alice");
    expect(mutation.state.status).toBe("error");
    expect(mutation.state.data).toBeUndefined();
    expect(client.getQueryData(read.queryKey)).toEqual(saved);
    expect(client.getQueryState(read.queryKey)?.isInvalidated).toBe(false);
    expect(writes).toBe(1);
  } finally {
    source.dispose();
    client.clear();
  }
});

test("an explicit add invalidates only the affected list reads and returns validated output", async () => {
  const requests: string[] = [];
  let added = false;
  const source = Lists.create({
    api: MediaApi.create({
      syntheticSession: {
        scope: "alice",
        accountObjectId: "mock-alice",
        accessToken: "synthetic-alice",
      },
      fetch: movieFetch([
        http.get("https://api.themoviedb.org/4/list/:id", ({ params, request }) => {
          requests.push(request.url);
          return HttpResponse.json({
            id: Number(params.id),
            results: added ? [{ title: "Added movie" }] : [],
          });
        }),
        http.post("https://api.themoviedb.org/4/list/7/items", async ({ request }) => {
          expect(request.headers.get("authorization")).toBe("Bearer synthetic-alice");
          expect(await request.json()).toEqual({ items: [{ media_type: "movie", media_id: 11 }] });
          added = true;
          return HttpResponse.json({
            success: true,
            results: [{ media_type: "movie", media_id: 11, success: true }],
          });
        }),
      ]),
    }),
  });
  try {
    const first = source.$.details({ id: 7 });
    const second = source.$.details({ id: 7, page: 2, language: "fr-FR" });
    const unrelated = source.$.details({ id: 8 });
    await client.query(first);
    await client.query(second);
    await client.query(unrelated);
    const options = source.addItems({ id: 7 });
    expect(requests).toHaveLength(3);
    const result = await client
      .getMutationCache()
      .build(client, options)
      .execute({ items: [{ media_type: "movie", media_id: 11 }] });
    expect(result.success).toBe(true);
    expect((await client.query(first)).results).toEqual([{ title: "Added movie" }]);
    await client.query(second);
    await client.query(unrelated);
    expect(requests).toHaveLength(5);
    expect(client.getQueryData(unrelated.queryKey)?.results).toEqual([]);
  } finally {
    source.dispose();
    client.clear();
  }
});

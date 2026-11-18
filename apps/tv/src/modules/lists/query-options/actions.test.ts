import { expect, test } from "bun:test";
import { QueryClient } from "@tanstack/preact-query";
import { http, HttpResponse } from "msw/http";
import { Lists } from "../main";
import { MediaApi } from "../../media-api/main";
import { movieFetch } from "../../../development/movie-http";

const client = new QueryClient({
  defaultOptions: { queries: { retry: 4 }, mutations: { retry: 4 } },
});

test("only explicit list mutations update items or clear, refresh affected reads and never retry", async () => {
  let clears = 0;
  let updates = 0;
  let reads = 0;
  let mode = "ok";
  const api = MediaApi.create({
    syntheticSession: {
      scope: "alice",
      accountObjectId: "v4-alice",
      accessToken: "synthetic-alice",
    },
    fetch: movieFetch([
      http.get("https://api.themoviedb.org/4/list/:id", ({ params }) => {
        reads++;
        return HttpResponse.json({
          name: `List ${String(params.id)}`,
          results: clears ? [] : [{ id: 11, title: updates ? "Comment updated" : "Saved item" }],
        });
      }),
      http.put("https://api.themoviedb.org/4/list/7/items", async ({ request }) => {
        updates++;
        expect(await request.json()).toEqual({
          items: [{ media_type: "movie", media_id: 11, comment: "Loved it" }],
        });
        expect(request.headers.get("authorization")).toBe("Bearer synthetic-alice");
        if (mode === "malformed") return HttpResponse.json({ success: "yes" });
        return HttpResponse.json({
          success: true,
          results: [{ media_type: "movie", media_id: 11, success: mode === "ok" }],
        });
      }),
      http.get("https://api.themoviedb.org/4/list/7/clear", () => {
        clears++;
        return HttpResponse.json(
          { success: mode === "ok", id: 7, items_deleted: 1 },
          { status: mode === "http" ? 503 : 200 },
        );
      }),
    ]),
  });
  const source = Lists.create({ api });
  try {
    const read = source.$.details({ id: 7 });
    const other = source.$.details({ id: 8 });
    await client.query(read);
    await client.query(other);
    await client.prefetchQuery(source.$.details({ id: 7, page: 1, language: "en-US" }));
    const clear = source.clear({ id: 7 });
    const update = source.updateItems({ id: 7 });
    expect(clears + updates).toBe(0);
    expect("clear" in source.$ || "updateItems" in source.$).toBe(false);
    expect("deleteList" in api || "request" in api || "execute" in api).toBe(false);
    const body = { items: [{ media_type: "movie", media_id: 11, comment: "Loved it" }] };
    await client.getMutationCache().build(client, update).execute(body);
    expect((await client.query(read)).results?.[0]?.title).toBe("Comment updated");
    await client.query(other);
    expect(reads).toBe(3);
    for (const failure of ["rejected", "malformed"]) {
      mode = failure;
      expect(
        await client
          .getMutationCache()
          .build(client, update)
          .execute(body)
          .catch((error: unknown) => error),
      ).toBeInstanceOf(Error);
      expect(client.getQueryData(read.queryKey)?.results?.[0]?.title).toBe("Comment updated");
      await client.query(read);
      expect(reads).toBe(3);
    }
    expect(updates).toBe(3);
    expect(
      await client
        .getMutationCache()
        .build(client, update)
        .execute({ items: [] })
        .catch((error: unknown) => error),
    ).toMatchObject({ message: "Choose items to update" });
    expect(updates).toBe(3);
    mode = "http";
    expect(
      await client
        .getMutationCache()
        .build(client, clear)
        .execute()
        .catch((error: unknown) => error),
    ).toMatchObject({ kind: "http", status: 503 });
    expect(clears).toBe(1);
    expect(client.getQueryData(read.queryKey)?.results?.[0]?.title).toBe("Comment updated");
    mode = "ok";
    await client.getMutationCache().build(client, clear).execute();
    expect((await client.query(read)).results).toEqual([]);
    expect(clears).toBe(2);
    api.session.replace(null);
    expect(client.getQueryData(read.queryKey)).toBeUndefined();
    expect(
      await client
        .getMutationCache()
        .build(client, clear)
        .execute()
        .catch((error: unknown) => error),
    ).toMatchObject({ message: "Mock account session is unavailable" });
    expect(clears).toBe(2);
  } finally {
    source.dispose();
    client.clear();
  }
});

test("optional or contradictory clear outcomes cannot claim success or discard saved data", async () => {
  let response: unknown = {};
  let reads = 0;
  const api = MediaApi.create({
    syntheticSession: {
      scope: "alice",
      accountObjectId: "v4-alice",
      accessToken: "synthetic-alice",
    },
    fetch: movieFetch([
      http.get("https://api.themoviedb.org/4/list/7", () => {
        reads++;
        return HttpResponse.json({ name: "Saved list" });
      }),
      http.get(
        "https://api.themoviedb.org/4/list/7/clear",
        () =>
          new HttpResponse(JSON.stringify(response), {
            headers: { "content-type": "application/json" },
          }),
      ),
    ]),
  });
  const source = Lists.create({ api });
  try {
    const read = source.$.details({ id: 7 });
    await client.query(read);
    for (const outcome of [
      {},
      { success: false, id: 7, items_deleted: 1 },
      { success: true, id: 8, items_deleted: 1 },
      { success: true, id: 7 },
      { success: true, id: 7, items_deleted: -1 },
    ]) {
      response = outcome;
      expect(
        await client
          .getMutationCache()
          .build(client, source.clear({ id: 7 }))
          .execute()
          .catch((error: unknown) => error),
      ).toMatchObject({ message: "List clear was not confirmed" });
      expect((await client.query(read)).name).toBe("Saved list");
    }
    expect(reads).toBe(1);
    response = { success: true, id: 7, items_deleted: 0 };
    await client
      .getMutationCache()
      .build(client, source.clear({ id: 7 }))
      .execute();
    await client.query(read);
    expect(reads).toBe(2);
  } finally {
    source.dispose();
    client.clear();
  }
});

test("every requested item needs its own affirmative matching update outcome", async () => {
  let second = 13;
  let confirmed = true;
  const api = MediaApi.create({
    syntheticSession: {
      scope: "alice",
      accountObjectId: "v4-alice",
      accessToken: "synthetic-alice",
    },
    fetch: movieFetch([
      http.put("https://api.themoviedb.org/4/list/7/items", () =>
        HttpResponse.json({
          success: true,
          results: [
            { media_type: "movie", media_id: 11, success: true },
            { media_type: "tv", media_id: second, success: confirmed },
          ],
        }),
      ),
    ]),
  });
  const source = Lists.create({ api });
  const body = {
    items: [
      { media_type: "movie", media_id: 11, comment: "Film" },
      { media_type: "tv", media_id: 12, comment: "Series" },
    ],
  };
  try {
    const options = source.updateItems({ id: 7 });
    expect(
      await client
        .getMutationCache()
        .build(client, options)
        .execute(body)
        .catch((error: unknown) => error),
    ).toMatchObject({ message: "List update was not confirmed" });
    second = 12;
    confirmed = false;
    expect(
      await client
        .getMutationCache()
        .build(client, options)
        .execute(body)
        .catch((error: unknown) => error),
    ).toMatchObject({ message: "List update was not confirmed" });
    confirmed = true;
    expect((await client.getMutationCache().build(client, options).execute(body)).success).toBe(
      true,
    );
  } finally {
    source.dispose();
    client.clear();
  }
});

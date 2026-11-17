import { expect, test } from "bun:test";
import { QueryClient } from "@tanstack/preact-query";
import { http, HttpResponse } from "msw/http";
import { movieFetch } from "../../development/movie-http";
import { MediaApi } from "../media-api/main";
import { Movie } from "./main";
const client = new QueryClient();

test("rating rejects a replaced session, late results and replayed HTTP failures", async () => {
  let finish = () => {};
  const ready = new Promise<void>((resolve) => {
    finish = resolve;
  });
  let started = () => {};
  const received = new Promise<void>((resolve) => {
    started = resolve;
  });
  let attempts = 0;
  const api = MediaApi.create({
    syntheticSession: { scope: "alice", accountObjectId: "alice", accessToken: "synthetic-alice" },
    fetch: movieFetch([
      http.post("https://api.themoviedb.org/3/movie/11/rating", async () => {
        attempts++;
        started();
        await ready;
        return HttpResponse.json({ status_code: 1 });
      }),
    ]),
  });
  const movie = Movie.create({ api });
  try {
    const options = movie.addRating({ id: 11 });
    const pending = client.getMutationCache().build(client, options).execute({ value: 8.5 });
    await received;
    movie.session.replace(null);
    finish();
    expect(await pending.catch((error: unknown) => error)).toMatchObject({
      name: "AbortError",
      kind: "cancelled",
    });
    expect(
      await client
        .getMutationCache()
        .build(client, options)
        .execute({ value: 8.5 })
        .catch((error: unknown) => error),
    ).toEqual(new Error("Mock account session is unavailable"));
    expect(attempts).toBe(1);
  } finally {
    finish();
    movie.dispose();
    client.clear();
  }
});

test("failed ratings are sanitized and never automatically retried", async () => {
  let attempts = 0;
  const movie = Movie.create({
    api: MediaApi.create({
      syntheticSession: {
        scope: "alice",
        accountObjectId: "alice",
        accessToken: "synthetic-alice",
      },
      fetch: movieFetch([
        http.post("https://api.themoviedb.org/3/movie/11/rating", () => {
          attempts++;
          return HttpResponse.json({ status_message: "unsafe upstream" }, { status: 503 });
        }),
      ]),
    }),
  });
  try {
    expect(
      await client
        .getMutationCache()
        .build(client, movie.addRating({ id: 11 }))
        .execute({ value: 8.5 })
        .catch((error: unknown) => error),
    ).toMatchObject({ name: "MediaRequestError", status: 503 });
    expect(attempts).toBe(1);
    expect(
      await client
        .getMutationCache()
        .build(client, movie.addRating({ id: 11 }))
        .execute({ value: NaN })
        .catch((error: unknown) => error),
    ).toBeInstanceOf(Error);
    expect(attempts).toBe(1);
  } finally {
    movie.dispose();
    client.clear();
  }
});

test("unconfigured ratings cannot execute", async () => {
  try {
    expect(
      await client
        .getMutationCache()
        .build(client, Movie.addRating({ id: 11 }))
        .execute({ value: 8.5 })
        .catch((error: unknown) => error),
    ).toEqual(new Error("Movie data source is unconfigured"));
  } finally {
    client.clear();
  }
});

test("rating is an explicit validated write, never a read or automatic retry", async () => {
  const bodies: unknown[] = [];
  const headers: (string | null)[] = [];
  const movie = Movie.create({
    api: MediaApi.create({
      syntheticSession: {
        scope: "alice",
        accountObjectId: "alice",
        accessToken: "synthetic-alice",
      },
      fetch: movieFetch([
        http.post("https://api.themoviedb.org/3/movie/11/rating", async ({ request }) => {
          bodies.push(await request.json());
          headers.push(request.headers.get("authorization"));
          return HttpResponse.json({ status_code: 1 });
        }),
      ]),
    }),
  });
  try {
    expect("addRating" in movie.$).toBe(false);
    const mutation = client.getMutationCache().build(client, movie.addRating({ id: 11 }));
    expect(await mutation.execute({ value: 8.5 })).toEqual({ status_code: 1 });
    expect(bodies).toEqual([{ value: 8.5 }]);
    expect(headers).toEqual(["Bearer synthetic-alice"]);
    expect(movie.addRating({ id: 11 }).retry).toBe(false);
  } finally {
    movie.dispose();
    client.clear();
  }
});

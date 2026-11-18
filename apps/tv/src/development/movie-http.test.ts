import { expect, test } from "bun:test";
import { http, HttpResponse } from "msw/http";
import { movieFetch } from "./movie-http";

test("the injected HTTP seam matches deterministically and refuses unmatched hosts and methods", async () => {
  const fetch = movieFetch([
    http.get("https://api.themoviedb.org/3/movie/11", () =>
      HttpResponse.json({ title: "Star Wars" }),
    ),
  ]);
  expect(await (await fetch("https://api.themoviedb.org/3/movie/11")).json()).toEqual({
    title: "Star Wars",
  });
  expect(
    await fetch("https://example.invalid/3/movie/11").catch((error: unknown) => error),
  ).toEqual(new Error("Unmatched movie mock request"));
  expect(
    await fetch("https://api.themoviedb.org/3/movie/11", { method: "POST" }).catch(
      (error: unknown) => error,
    ),
  ).toEqual(new Error("Unmatched movie mock request"));
});

test("an MSW network error rejects like fetch instead of returning HTTP status zero", async () => {
  const fetch = movieFetch([
    http.get("https://api.themoviedb.org/3/movie/11", () => HttpResponse.error()),
  ]);
  const outcome = await fetch("https://api.themoviedb.org/3/movie/11").catch(
    (error: unknown) => error,
  );
  expect(outcome).toBeInstanceOf(TypeError);
  expect(outcome).toHaveProperty("message", "Mock network request failed");
});

test("a pre-cancelled mock request never reaches its HTTP handler", async () => {
  let requests = 0;
  const fetch = movieFetch([
    http.get("https://api.themoviedb.org/3/movie/11", () => {
      requests++;
      return HttpResponse.json({ title: "Star Wars" });
    }),
  ]);
  const controller = new AbortController();
  controller.abort();
  const outcome = await fetch("https://api.themoviedb.org/3/movie/11", {
    signal: controller.signal,
  }).catch((error: unknown) => error);
  expect(outcome).toHaveProperty("name", "AbortError");
  expect(requests).toBe(0);
});

test("an in-flight mock request stops on deliberate cancellation before the handler finishes", async () => {
  let entered = () => {};
  let release = () => {};
  const started = new Promise<void>((resolve) => {
    entered = resolve;
  });
  const ready = new Promise<void>((resolve) => {
    release = resolve;
  });
  const fetch = movieFetch([
    http.get("https://api.themoviedb.org/3/movie/11", async () => {
      entered();
      await ready;
      return HttpResponse.json({ title: "Star Wars" });
    }),
  ]);
  const controller = new AbortController();
  const pending = fetch("https://api.themoviedb.org/3/movie/11", {
    signal: controller.signal,
  }).catch((error: unknown) => error);
  try {
    await started;
    controller.abort();
    const outcome = await Promise.race([
      pending,
      new Promise<string>((resolve) => setTimeout(() => resolve("still pending"), 50)),
    ]);
    expect(outcome).toHaveProperty("name", "AbortError");
    expect(outcome).toHaveProperty("message", "Mock request cancelled");
  } finally {
    release();
    await pending;
  }
});

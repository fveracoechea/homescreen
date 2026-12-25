import { expect, test } from "bun:test";
import { ConfigProvider, Effect, Fiber, Layer } from "effect";
import { FetchHttpClient } from "effect/http";
import { EffectTest } from "../../lib/effect-test";
import { Tmdb } from "./main";

const layer = Tmdb.layer.pipe(
  Layer.provide(
    ConfigProvider.layer(
      ConfigProvider.fromUnknown({ TMDB_API_ACCESS_TOKEN: "synthetic-test-token" }),
    ),
  ),
);

interface UpstreamInput<A, E> {
  respond: (request: Request) => Response | Promise<Response>;
  effect: Effect.Effect<A, E, Tmdb>;
}

function withUpstream<A, E>(input: UpstreamInput<A, E>) {
  const { respond, effect } = input;
  const fetch: typeof globalThis.fetch = Object.assign(
    async (input: string | URL | Request, init?: RequestInit) =>
      respond(
        input instanceof Request ? new Request(input, init) : new Request(String(input), init),
      ),
    { preconnect() {} },
  );
  return EffectTest.run({
    layer: layer.pipe(Layer.provideMerge(Layer.succeed(FetchHttpClient.Fetch, fetch))),
    effect,
  });
}

test("the TMDB catalog attaches credentials at the upstream seam and validates the payload", () => {
  return withUpstream({
    respond: (request) => {
      expect(new URL(request.url).hostname).toBe("api.themoviedb.org");
      expect(new URL(request.url).pathname).toBe("/3/movie/popular");
      expect(request.headers.get("authorization")).toBe("Bearer synthetic-test-token");
      return Response.json({ results: [{ id: "not-a-number" }] });
    },
    effect: Effect.gen(function* () {
      const tmdb = yield* Tmdb;
      const failure = yield* Effect.flip(tmdb.catalog("popular"));
      expect(failure.reason).toBe("invalid-response");
    }),
  });
});

test("Movie and TV show videos stay separate and completed lookups can see fresh data", () => {
  let movieKey = "old-film";
  return withUpstream({
    respond: (request) => {
      const url = new URL(request.url);
      expect(url.searchParams.get("language")).toBe("en-US");
      const key = url.pathname === "/3/movie/7/videos" ? movieKey : "show-video";
      return Response.json({ results: [{ key }] });
    },
    effect: Effect.gen(function* () {
      const { videos } = yield* Tmdb;
      const [movie, show] = yield* Effect.all([videos.movie(7), videos.show(7)], {
        concurrency: "unbounded",
      });
      expect(movie.results).toEqual([{ key: "old-film" }]);
      expect(show.results).toEqual([{ key: "show-video" }]);
      movieKey = "new-film";
      const updated = yield* videos.movie(7);
      expect(updated.results).toEqual([{ key: "new-film" }]);
    }),
  });
});

test("an invalid video response never poisons the next attempt", () => {
  let starts = 0;
  return withUpstream({
    respond: () =>
      Response.json({ results: ++starts === 1 ? "not-an-array" : [{ key: "recovered" }] }),
    effect: Effect.gen(function* () {
      const { videos } = yield* Tmdb;
      const failure = yield* Effect.flip(videos.show(7));
      expect(failure.reason).toBe("invalid-response");
      const updated = yield* videos.show(7);
      expect(updated.results).toEqual([{ key: "recovered" }]);
    }),
  });
});

test("interrupting the first video waiter leaves another waiter running", () => {
  const release = Promise.withResolvers<void>();
  const started = Promise.withResolvers<AbortSignal>();
  let starts = 0;
  return withUpstream({
    respond: async (request) => {
      starts += 1;
      started.resolve(request.signal);
      await release.promise;
      request.signal.throwIfAborted();
      return Response.json({ results: [{ key: "shared" }] });
    },
    effect: Effect.gen(function* () {
      const { videos } = yield* Tmdb;
      const first = yield* Effect.forkChild(videos.movie(7));
      const signal = yield* Effect.promise(() => started.promise);
      const second = yield* Effect.forkChild(videos.movie(7));
      yield* Effect.yieldNow;
      yield* Fiber.interrupt(first);
      expect(signal.aborted).toBe(false);
      release.resolve();
      expect((yield* Fiber.join(second)).results).toEqual([{ key: "shared" }]);
      expect(starts).toBe(1);
    }).pipe(Effect.ensuring(Effect.sync(release.resolve))),
  });
});

test("exceeding the Movie capacity evicts its oldest key without evicting TV shows", () => {
  const starts = new Map<string, number>();
  const release = Promise.withResolvers<void>();
  let movieStarted = Promise.withResolvers<void>();
  const showStarted = Promise.withResolvers<void>();
  const movieRestarted = Promise.withResolvers<void>();
  return withUpstream({
    respond: async (request) => {
      const { pathname } = new URL(request.url);
      const attempt = (starts.get(pathname) ?? 0) + 1;
      starts.set(pathname, attempt);
      if (pathname.startsWith("/3/tv/")) showStarted.resolve();
      else if (attempt === 2) movieRestarted.resolve();
      else movieStarted.resolve();
      await release.promise;
      return Response.json({ results: [{ key: `attempt-${attempt}` }] });
    },
    effect: Effect.gen(function* () {
      const { videos } = yield* Tmdb;
      const show = yield* Effect.forkChild(videos.show(1));
      yield* Effect.promise(() => showStarted.promise);
      const firstMovie = yield* Effect.forkChild(videos.movie(1));
      yield* Effect.promise(() => movieStarted.promise);
      for (let id = 2; id <= 33; id++) {
        movieStarted = Promise.withResolvers<void>();
        yield* Effect.forkChild(videos.movie(id));
        yield* Effect.promise(() => movieStarted.promise);
      }
      const nextMovie = yield* Effect.forkChild(videos.movie(1));
      yield* Effect.promise(() => movieRestarted.promise);
      const nextShow = yield* Effect.forkChild(videos.show(1));
      yield* Effect.yieldNow;
      release.resolve();
      expect((yield* Fiber.join(firstMovie)).results).toEqual([{ key: "attempt-1" }]);
      expect((yield* Fiber.join(nextMovie)).results).toEqual([{ key: "attempt-2" }]);
      expect((yield* Fiber.join(nextShow)).results).toEqual((yield* Fiber.join(show)).results);
      expect(starts.get("/3/tv/1/videos")).toBe(1);
    }).pipe(Effect.ensuring(Effect.sync(release.resolve))),
  });
});

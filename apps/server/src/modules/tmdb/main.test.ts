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

function withUpstream<A, E>(
  respond: (request: Request) => Response | Promise<Response>,
  effect: Effect.Effect<A, E, Tmdb>,
) {
  const fetch: typeof globalThis.fetch = Object.assign(
    async (input: string | URL | Request, init?: RequestInit) =>
      respond(
        input instanceof Request ? new Request(input, init) : new Request(String(input), init),
      ),
    { preconnect() {} },
  );
  return EffectTest.run({
    layer,
    effect: effect.pipe(Effect.provideService(FetchHttpClient.Fetch, fetch)),
  });
}

test("the TMDB catalog attaches credentials at the upstream seam and validates the payload", () => {
  return withUpstream(
    (request) => {
      expect(new URL(request.url).hostname).toBe("api.themoviedb.org");
      expect(new URL(request.url).pathname).toBe("/3/movie/popular");
      expect(request.headers.get("authorization")).toBe("Bearer synthetic-test-token");
      return Response.json({ results: [{ id: "not-a-number" }] });
    },
    Effect.gen(function* () {
      const tmdb = yield* Tmdb;
      const failure = yield* Effect.flip(tmdb.catalog("popular"));
      expect(failure.reason).toBe("invalid-response");
    }),
  );
});

test("Movie and TV show videos stay separate and completed lookups can see fresh data", () => {
  let movieKey = "old-film";
  return withUpstream(
    (request) => {
      const url = new URL(request.url);
      expect(url.searchParams.get("language")).toBe("en-US");
      const key = url.pathname === "/3/movie/7/videos" ? movieKey : "show-video";
      return Response.json({ results: [{ key }] });
    },
    Effect.gen(function* () {
      const { discovery } = yield* Tmdb;
      const [movie, show] = yield* Effect.all([discovery.movieVideos(7), discovery.tvVideos(7)], {
        concurrency: "unbounded",
      });
      expect(movie.results).toEqual([{ key: "old-film" }]);
      expect(show.results).toEqual([{ key: "show-video" }]);
      movieKey = "new-film";
      const updated = yield* discovery.movieVideos(7);
      expect(updated.results).toEqual([{ key: "new-film" }]);
    }),
  );
});

test("an invalid video response never poisons the next attempt", () => {
  let starts = 0;
  return withUpstream(
    () => Response.json({ results: ++starts === 1 ? "not-an-array" : [{ key: "recovered" }] }),
    Effect.gen(function* () {
      const { discovery } = yield* Tmdb;
      const failure = yield* Effect.flip(discovery.tvVideos(7));
      expect(failure.reason).toBe("invalid-response");
      const updated = yield* discovery.tvVideos(7);
      expect(updated.results).toEqual([{ key: "recovered" }]);
    }),
  );
});

test("interrupting the first video waiter leaves another waiter running", () => {
  const release = Promise.withResolvers<void>();
  let starts = 0;
  return withUpstream(
    async (request) => {
      starts += 1;
      await release.promise;
      request.signal.throwIfAborted();
      return Response.json({ results: [{ key: "shared" }] });
    },
    Effect.gen(function* () {
      const { discovery } = yield* Tmdb;
      const start = { startImmediately: true };
      const first = yield* Effect.forkChild(discovery.movieVideos(7), start);
      const second = yield* Effect.forkChild(discovery.movieVideos(7), start);
      yield* Fiber.interrupt(first);
      release.resolve();
      expect((yield* Fiber.join(second)).results).toEqual([{ key: "shared" }]);
      expect(starts).toBe(1);
    }),
  );
});

test("exceeding the Movie capacity evicts its oldest key without evicting TV shows", () => {
  const starts = new Map<string, number>();
  const release = Promise.withResolvers<void>();
  return withUpstream(
    async (request) => {
      const { pathname } = new URL(request.url);
      const attempt = (starts.get(pathname) ?? 0) + 1;
      starts.set(pathname, attempt);
      await release.promise;
      return Response.json({ results: [{ key: `attempt-${attempt}` }] });
    },
    Effect.gen(function* () {
      const { discovery } = yield* Tmdb;
      const start = { startImmediately: true };
      const show = yield* Effect.forkChild(discovery.tvVideos(1), start);
      const firstMovie = yield* Effect.forkChild(discovery.movieVideos(1), start);
      for (let id = 2; id <= 33; id++) {
        yield* Effect.forkChild(discovery.movieVideos(id), start);
      }
      const nextMovie = yield* Effect.forkChild(discovery.movieVideos(1), start);
      const nextShow = yield* Effect.forkChild(discovery.tvVideos(1), start);
      release.resolve();
      expect((yield* Fiber.join(firstMovie)).results).toEqual([{ key: "attempt-1" }]);
      expect((yield* Fiber.join(nextMovie)).results).toEqual([{ key: "attempt-2" }]);
      expect((yield* Fiber.join(nextShow)).results).toEqual((yield* Fiber.join(show)).results);
    }),
  );
});

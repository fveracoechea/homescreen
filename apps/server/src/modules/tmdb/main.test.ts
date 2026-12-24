import { expect, test } from "bun:test";
import { ConfigProvider, Effect, Layer } from "effect";
import { FetchHttpClient } from "effect/http";
import { EffectTest } from "../../lib/effect-test";
import { Tmdb } from "./main";

test("the TMDB catalog attaches credentials at the upstream seam and validates the payload", () => {
  const fetch: typeof globalThis.fetch = Object.assign(
    async (input: string | URL | Request, init?: RequestInit) => {
      const request =
        input instanceof Request ? new Request(input, init) : new Request(String(input), init);
      expect(new URL(request.url).hostname).toBe("api.themoviedb.org");
      expect(new URL(request.url).pathname).toBe("/3/movie/popular");
      expect(request.headers.get("authorization")).toBe("Bearer synthetic-test-token");
      return Response.json({ results: [{ id: "not-a-number" }] });
    },
    { preconnect() {} },
  );
  return EffectTest.run({
    layer: Tmdb.layer.pipe(
      Layer.provide(
        ConfigProvider.layer(
          ConfigProvider.fromUnknown({ TMDB_API_ACCESS_TOKEN: "synthetic-test-token" }),
        ),
      ),
    ),
    effect: Effect.gen(function* () {
      const tmdb = yield* Tmdb;
      const failure = yield* Effect.flip(tmdb.catalog("popular"));
      expect(failure.reason).toBe("invalid-response");
    }).pipe(Effect.provideService(FetchHttpClient.Fetch, fetch)),
  });
});

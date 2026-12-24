import { expect, test } from "bun:test";
import { Effect } from "effect";
import { FetchHttpClient } from "effect/http";
import { EffectTest } from "../../lib/effect-test";
import { OpenMeteo } from "./main";

test("selects the exact ZIP and rejects a malformed forecast", () => {
  const fetch: typeof globalThis.fetch = Object.assign(
    async (input: string | URL | Request) => {
      const url = new URL(input instanceof Request ? input.url : input);
      if (url.pathname.endsWith("/search")) {
        expect(url.searchParams.get("countryCode")).toBe("US");
        return Response.json({
          results: [
            { latitude: 1, longitude: 2, postcodes: ["02138"] },
            { latitude: 42, longitude: -71, postcodes: ["02139"] },
          ],
        });
      }
      expect(url.searchParams.get("latitude")).toBe("42");
      expect(url.searchParams.get("forecast_days")).toBe("8");
      return Response.json({ current: { time: 1.5 } });
    },
    { preconnect() {} },
  );

  return EffectTest.run({
    layer: OpenMeteo.layer,
    effect: Effect.gen(function* () {
      const provider = yield* OpenMeteo;
      const coordinates = yield* provider.locate("02139");
      expect(coordinates).toEqual({ latitude: 42, longitude: -71 });
      const failure = yield* Effect.flip(provider.forecast({ coordinates, days: 8 }));
      expect(failure.reason).toBe("invalid-response");
    }).pipe(Effect.provideService(FetchHttpClient.Fetch, fetch)),
  });
});

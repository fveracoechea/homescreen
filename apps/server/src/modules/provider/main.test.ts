import { expect, test } from "bun:test";
import { Effect, Layer, Schema } from "effect";
import { HttpClient, HttpClientResponse } from "effect/http";
import { TestClock } from "effect/testing";
import { EffectTest } from "../../lib/effect-test";
import { Provider } from "./main";

test("a provider Retry-After date suppresses upstream sends until the cooldown expires", () =>
  EffectTest.run({
    layer: Layer.empty,
    effect: Effect.gen(function* () {
      let sends = 0;
      const client = HttpClient.withScope(
        HttpClient.make((request) =>
          Effect.sync(() => {
            sends += 1;
            const response =
              sends === 1
                ? new Response(null, {
                    status: 429,
                    headers: { "retry-after": "Thu, 01 Jan 1970 00:00:02 GMT" },
                  })
                : Response.json({ temperature: 48 });
            return HttpClientResponse.fromWeb(request, response);
          }),
        ),
      );
      const { measure } = Provider.makeReadMetrics<"forecast">({
        prefix: "open_meteo",
        report: "Open-Meteo metrics",
        intervalSetting: "OPEN_METEO_METRICS_LOG_INTERVAL_MS",
      });
      const read = Provider.read({
        cooldown: Provider.makeCooldown(),
        measure,
        operation: "forecast",
        request: client.get("https://example.test/forecast"),
        schema: Schema.Struct({ temperature: Schema.Int }),
        timeout: "4 seconds",
      });

      expect(yield* Effect.flip(read)).toEqual({ reason: "provider-rejection", status: 429 });
      yield* TestClock.adjust("1999 millis");
      expect(yield* Effect.flip(read)).toEqual({ reason: "provider-cooldown", status: 429 });
      expect(sends).toBe(1);

      yield* TestClock.adjust("1 millis");
      expect(yield* read).toEqual({ temperature: 48 });
      expect(sends).toBe(2);
    }),
  }));

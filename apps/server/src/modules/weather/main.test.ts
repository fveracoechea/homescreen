import { expect, test } from "bun:test";
import { ConfigProvider, Deferred, Effect, Fiber, Layer, Logger, Ref } from "effect";
import { TestClock } from "effect/testing";
import { OpenMeteo } from "../open-meteo/main";
import { Weather } from "./main";

test.each([
  [{}, false],
  [{ ZIP_CODE: "" }, false],
  [{ ZIP_CODE: " " }, true],
  [{ ZIP_CODE: "0213A-private" }, true],
])(
  "disabled weather skips Open-Meteo and warns only for invalid ZIPs: %j",
  async (config, warn) => {
    const warnings: unknown[] = [];
    const unused = Effect.die("Disabled weather must not request upstream data");
    const layer = Weather.layerNoDeps.pipe(
      Layer.provide([
        ConfigProvider.layer(ConfigProvider.fromUnknown(config)),
        Logger.layer([Logger.make(({ message }) => warnings.push(message))]),
        Layer.succeed(OpenMeteo, OpenMeteo.of({ locate: () => unused, forecast: () => unused })),
      ]),
    );
    const readings = await Effect.runPromise(
      Effect.gen(function* () {
        const weather = yield* Weather;
        return [yield* weather.read, yield* weather.read];
      }).pipe(Effect.provide(layer)),
    );
    expect(readings).toEqual([{ weather: null }, { weather: null }]);
    expect(warnings).toEqual(warn ? [["Invalid ZIP_CODE; weather is disabled"]] : []);
  },
);

test("concurrent reads share a forecast that stays fresh for ten minutes", async () => {
  const count = Ref.makeUnsafe(0);
  const release = Deferred.makeUnsafe<void>();
  const upstream = Layer.succeed(
    OpenMeteo,
    OpenMeteo.of({
      locate: (zip) => {
        expect(zip).toBe("02139");
        return Effect.succeed({ latitude: 42, longitude: -71 });
      },
      forecast: Effect.fnUntraced(function* () {
        const request = yield* Ref.updateAndGet(count, (value) => value + 1);
        yield* Deferred.await(release);
        return {
          current: { temperature_2m: request === 1 ? 48 : 52, weather_code: 0, is_day: 1 },
          timezone: "America/New_York",
          utc_offset_seconds: -18000,
        };
      }),
    }),
  );
  const layer = Weather.layerNoDeps.pipe(
    Layer.provideMerge(
      Layer.mergeAll(
        ConfigProvider.layer(ConfigProvider.fromUnknown({ ZIP_CODE: " 02139 " })),
        upstream,
        TestClock.layer(),
      ),
    ),
  );
  await Effect.runPromise(
    Effect.gen(function* () {
      const { read } = yield* Weather;
      const first = yield* Effect.forkChild(read, { startImmediately: true });
      const second = yield* Effect.forkChild(read, { startImmediately: true });
      expect(yield* Ref.get(count)).toBe(1);
      yield* Deferred.succeed(release, undefined);
      expect((yield* Fiber.join(first)).weather?.temperatureF).toBe(48);
      expect((yield* Fiber.join(second)).weather?.temperatureF).toBe(48);

      yield* TestClock.adjust("599999 millis");
      expect((yield* read).weather?.temperatureF).toBe(48);
      expect(yield* Ref.get(count)).toBe(1);
      yield* TestClock.adjust("1 millis");
      expect((yield* read).weather?.temperatureF).toBe(52);
      expect(yield* Ref.get(count)).toBe(2);
    }).pipe(Effect.provide(layer)),
  );
});

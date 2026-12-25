import { expect, test } from "bun:test";
import { Cause, ConfigProvider, Deferred, Effect, Exit, Fiber, Layer, Logger, Ref } from "effect";
import { TestClock } from "effect/testing";
import { EffectTest } from "../../lib/effect-test";
import { OpenMeteo, OpenMeteoError, type OpenMeteoShape } from "../open-meteo/main";
import { Weather } from "./main";

function weatherLayer(forecast: OpenMeteoShape["forecast"]) {
  return Weather.layerNoDeps.pipe(
    Layer.provide([
      ConfigProvider.layer(ConfigProvider.fromUnknown({ ZIP_CODE: " 02139 " })),
      Layer.succeed(OpenMeteo, {
        locate: (zip) => {
          expect(zip).toBe("02139");
          return Effect.succeed({ latitude: 42, longitude: -71 });
        },
        forecast,
      }),
    ]),
  );
}

function forecastAt(temperatureF: number) {
  return {
    current: { temperature_2m: temperatureF, weather_code: 0, is_day: 1 },
    timezone: "America/New_York",
    utc_offset_seconds: -18000,
  };
}

function gatedForecast() {
  const count = Ref.makeUnsafe(0);
  const started = Deferred.makeUnsafe<void>();
  const release = Deferred.makeUnsafe<void>();
  const layer = weatherLayer(
    Effect.fnUntraced(function* () {
      const request = yield* Ref.updateAndGet(count, (value) => value + 1);
      yield* Deferred.succeed(started, undefined);
      yield* Deferred.await(release);
      return forecastAt(request === 1 ? 48 : 52);
    }),
  );
  return { layer, count, started, release };
}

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
    const readings = await EffectTest.run({
      layer,
      effect: Effect.gen(function* () {
        const weather = yield* Weather;
        return [yield* weather.read, yield* weather.read];
      }),
    });
    expect(readings).toEqual([{ weather: null }, { weather: null }]);
    expect(warnings).toEqual(warn ? [["Invalid ZIP_CODE; weather is disabled"]] : []);
  },
);

test("concurrent reads share a forecast that stays fresh for ten minutes", async () => {
  const { layer, count, started, release } = gatedForecast();
  await EffectTest.run({
    layer,
    effect: Effect.gen(function* () {
      const { read } = yield* Weather;
      const first = yield* Effect.forkChild(read);
      yield* Deferred.await(started);
      const second = yield* Effect.forkChild(read, { startImmediately: true });

      yield* TestClock.adjust("1 minute");
      yield* Deferred.succeed(release, undefined);
      expect((yield* Fiber.join(first)).weather?.temperatureF).toBe(48);
      expect((yield* Fiber.join(second)).weather?.temperatureF).toBe(48);

      yield* TestClock.adjust("599999 millis");
      expect((yield* read).weather?.temperatureF).toBe(48);
      expect(yield* Ref.get(count)).toBe(1);
      yield* TestClock.adjust("1 millis");
      expect((yield* read).weather?.temperatureF).toBe(52);
      expect(yield* Ref.get(count)).toBe(2);
    }),
  });
});

test("cancelling the first Weather caller leaves the shared forecast running for the other", async () => {
  const { layer, count, started, release } = gatedForecast();
  await EffectTest.run({
    layer,
    effect: Effect.gen(function* () {
      const { read } = yield* Weather;
      const first = yield* Effect.forkChild(read);
      yield* Deferred.await(started);
      const second = yield* Effect.forkChild(read, { startImmediately: true });

      yield* Fiber.interrupt(first);
      const cancelled = yield* Fiber.await(first);
      expect(Exit.isFailure(cancelled) && Cause.hasInterruptsOnly(cancelled.cause)).toBe(true);

      yield* Deferred.succeed(release, undefined);
      expect((yield* Fiber.join(second)).weather?.temperatureF).toBe(48);
      expect(yield* Ref.get(count)).toBe(1);
    }),
  });
});

test("cancelling both Weather callers stops the forecast and lets the next read start fresh", async () => {
  const count = Ref.makeUnsafe(0);
  const started = Deferred.makeUnsafe<void>();
  const stopped = Deferred.makeUnsafe<void>();
  const layer = weatherLayer(
    Effect.fnUntraced(function* () {
      const request = yield* Ref.updateAndGet(count, (value) => value + 1);
      if (request === 1) {
        return yield* Deferred.succeed(started, undefined).pipe(
          Effect.andThen(Effect.never),
          Effect.onInterrupt(() => Deferred.succeed(stopped, undefined)),
        );
      }
      return forecastAt(52);
    }),
  );

  await EffectTest.run({
    layer,
    effect: Effect.gen(function* () {
      const { read } = yield* Weather;
      const first = yield* Effect.forkChild(read);
      yield* Deferred.await(started);
      const second = yield* Effect.forkChild(read, { startImmediately: true });

      yield* Fiber.interrupt(first);
      expect(yield* Deferred.isDone(stopped)).toBe(false);
      yield* Fiber.interrupt(second);
      const cancelled = yield* Fiber.await(second);
      expect(Exit.isFailure(cancelled) && Cause.hasInterruptsOnly(cancelled.cause)).toBe(true);
      expect(yield* Deferred.isDone(stopped)).toBe(true);
      expect((yield* read).weather?.temperatureF).toBe(52);
    }),
  });
});

test("the next Weather read recovers immediately after a forecast timeout", async () => {
  const count = Ref.makeUnsafe(0);
  const layer = weatherLayer(
    Effect.fnUntraced(function* () {
      const request = yield* Ref.updateAndGet(count, (value) => value + 1);
      if (request === 1) return yield* new OpenMeteoError({ reason: "timeout" });
      return forecastAt(52);
    }),
  );

  await EffectTest.run({
    layer,
    effect: Effect.gen(function* () {
      const { read } = yield* Weather;
      expect(yield* Effect.flip(read)).toMatchObject({
        _tag: "Weather.WeatherError",
        reason: "timeout",
      });
      expect((yield* read).weather?.temperatureF).toBe(52);
    }),
  });
});

test("a fresh Weather Layer fetches without reusing the previous Layer's forecast", async () => {
  const count = Ref.makeUnsafe(0);
  const layer = weatherLayer(
    Effect.fnUntraced(function* () {
      const request = yield* Ref.updateAndGet(count, (value) => value + 1);
      return forecastAt(request === 1 ? 48 : 52);
    }),
  );
  const effect = Effect.gen(function* () {
    const { read } = yield* Weather;
    return yield* read;
  });

  expect((await EffectTest.run({ layer, effect })).weather?.temperatureF).toBe(48);
  expect((await EffectTest.run({ layer, effect })).weather?.temperatureF).toBe(52);
});

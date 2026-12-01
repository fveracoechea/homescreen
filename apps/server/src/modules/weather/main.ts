import { Cache, Config, Context, DateTime, Effect, Exit, Layer, Option, Schema } from "effect";
import { WeatherOutput } from "@homescreen/contracts/media/main";
import { OpenMeteo, type Forecast } from "../open-meteo/main";
import { WeatherError } from "./errors";

export { WeatherError } from "./errors";

type Reading = NonNullable<typeof WeatherOutput.Type.weather>;
const Zip = Schema.Trim.check(Schema.isPattern(/^\d{5}$/));
const forecastDays = 8;

function localDate(time: string | number | undefined, offset: number) {
  if (typeof time !== "number") return;
  const date = Option.map(DateTime.make((time + offset) * 1000), DateTime.formatIsoDateUtc);
  return Option.getOrUndefined(Option.filter(date, (value) => /^\d{4}-\d{2}-\d{2}$/.test(value)));
}

function readDaylight(daylight: number | undefined) {
  if (daylight === 0 || daylight === 1) return daylight === 1;
}

function readHumidity(humidity: number | undefined) {
  return humidity !== undefined && humidity >= 0 && humidity <= 100 ? humidity : null;
}

function readHours(hourly: Forecast["hourly"]): Reading["hourly"] {
  if (!hourly?.time) return [];
  const samples: Array<Reading["hourly"][number]> = [];
  for (const [index, time] of hourly.time.entries()) {
    const temperatureF = hourly.temperature_2m?.[index];
    if (typeof time !== "number" || temperatureF === undefined) continue;
    const conditionCode = hourly.weather_code?.[index];
    const isDay = readDaylight(hourly.is_day?.[index]);
    samples.push({
      timestamp: time * 1000,
      temperatureF,
      humidityPercent: readHumidity(hourly.relative_humidity_2m?.[index]),
      ...(conditionCode === undefined ? {} : { conditionCode }),
      ...(isDay === undefined ? {} : { isDay }),
    });
  }
  return samples;
}

function readNextDays(
  daily: Forecast["daily"],
  today: string,
  offset: number,
): Reading["nextDays"] {
  const {
    time,
    temperature_2m_max: highs = [],
    temperature_2m_min: lows = [],
    weather_code: codes = [],
  } = daily ?? {};
  if (!time || localDate(time[0], offset) !== today) return [];
  const days: Array<Reading["nextDays"][number]> = [];
  for (let index = 1; index < Math.min(time.length, forecastDays); index++) {
    const date = localDate(time[index], offset);
    const highF = highs[index];
    const lowF = lows[index];
    const conditionCode = codes[index];
    if (!date || date <= today) continue;
    if (highF === undefined || lowF === undefined || highF < lowF || conditionCode === undefined)
      continue;
    days.push({ date, highF, lowF, conditionCode });
  }
  return days;
}

function normalize({
  current,
  hourly,
  daily,
  timezone,
  utc_offset_seconds,
}: Forecast): Reading | undefined {
  if (!current || !timezone || utc_offset_seconds === undefined) return;
  const { temperature_2m: temperatureF, weather_code: conditionCode, is_day: daylight } = current;
  const isDay = readDaylight(daylight);
  if (temperatureF === undefined || conditionCode === undefined || isDay === undefined) return;
  const date = localDate(current.time, utc_offset_seconds);
  return {
    temperatureF,
    conditionCode,
    isDay,
    timeZone: timezone,
    hourly: readHours(hourly),
    nextDays: date ? readNextDays(daily, date, utc_offset_seconds) : [],
  };
}

export class Weather extends Context.Service<
  Weather,
  { readonly read: Effect.Effect<typeof WeatherOutput.Type, WeatherError> }
>()("@homescreen/server/weather/main/Weather") {
  static readonly layerNoDeps = Layer.effect(
    Weather,
    Effect.gen(function* () {
      const openMeteo = yield* OpenMeteo;
      const configured = yield* Config.option(Config.String("ZIP_CODE"));
      const disabled = Weather.of({ read: Effect.succeed({ weather: null }) });
      if (Option.isNone(configured) || configured.value === "") return disabled;
      const zip = yield* Schema.decodeEffect(Zip)(configured.value).pipe(Effect.option);
      if (Option.isNone(zip)) {
        yield* Effect.logWarning("Invalid ZIP_CODE; weather is disabled");
        return disabled;
      }

      const lookup = Effect.fn("Weather.lookup")(
        function* (zip: string) {
          const coordinates = yield* openMeteo.locate(zip);
          const forecast = yield* openMeteo.forecast(coordinates, forecastDays);
          const weather = normalize(forecast);
          if (!weather) return yield* new WeatherError({ reason: "incomplete-current" });
          return yield* Schema.decodeEffect(WeatherOutput)({ weather });
        },
        Effect.mapError((error) =>
          error instanceof WeatherError
            ? error
            : new WeatherError({
                reason: error._tag === "OpenMeteoError" ? error.reason : "invalid-response",
              }),
        ),
      );
      const readings = yield* Cache.makeWith(lookup, {
        capacity: 1,
        timeToLive: (exit) => (Exit.isSuccess(exit) ? "10 minutes" : "0 seconds"),
      });
      return Weather.of({ read: Cache.get(readings, zip.value) });
    }),
  );

  static readonly layer = Weather.layerNoDeps.pipe(Layer.provide(OpenMeteo.layer));
}

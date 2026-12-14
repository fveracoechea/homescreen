import { DateTime, Option, Schema } from "effect";
import { Rpc } from "effect/rpc";

const CalendarDate = Schema.String.check(
  Schema.isPattern(/^\d{4}-\d{2}-\d{2}$/),
  Schema.makeFilter((date) =>
    Option.exists(DateTime.make(date), (value) => DateTime.formatIsoDateUtc(value) === date),
  ),
);

const WeatherReading = Schema.Struct({
  temperatureF: Schema.Finite,
  conditionCode: Schema.Int,
  isDay: Schema.Boolean,
  timeZone: Schema.String,
  hourly: Schema.Array(
    Schema.Struct({
      timestamp: Schema.Int,
      temperatureF: Schema.Finite,
      humidityPercent: Schema.NullOr(
        Schema.Finite.check(Schema.isBetween({ minimum: 0, maximum: 100 })),
      ),
      conditionCode: Schema.optionalKey(Schema.Int),
      isDay: Schema.optionalKey(Schema.Boolean),
    }),
  ),
  nextDays: Schema.Array(
    Schema.Struct({
      date: CalendarDate,
      highF: Schema.Finite,
      lowF: Schema.Finite,
      conditionCode: Schema.Int,
    }),
  ).check(Schema.isMaxLength(7)),
});

export const WeatherOutput = Schema.Struct({ weather: Schema.NullOr(WeatherReading) });

export class WeatherUnavailable extends Schema.TaggedError<
  WeatherUnavailable,
  { readonly brand: unique symbol }
>()("WeatherUnavailable", {}) {}

export const WeatherRpc = Rpc.make("Weather", {
  payload: Schema.Record(Schema.String, Schema.Never),
  success: WeatherOutput,
  error: WeatherUnavailable,
}).annotate(Rpc.ParseOptions, { onExcessProperty: "error" });

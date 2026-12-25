import { Effect, type Schema, type Scope } from "effect";
import { HttpClient, type HttpClientError, type HttpClientResponse } from "effect/http";
import { Provider } from "../provider/main";
import { OpenMeteoError } from "./errors";
import { GetV1ForecastResponse } from "./forecast.generated";
import { SearchLocationsResponse } from "./geocoding.generated";
import type { OpenMeteoShape } from "./main";

export type Forecast = typeof GetV1ForecastResponse.Type;

export interface Coordinates {
  readonly latitude: number;
  readonly longitude: number;
}

export interface ForecastInput {
  readonly coordinates: Coordinates;
  readonly days: number;
}

interface ReadInput<S> {
  operation: "locate" | "forecast";
  schema: S;
  request: Effect.Effect<
    HttpClientResponse.HttpClientResponse,
    HttpClientError.HttpClientError,
    Scope.Scope
  >;
}

export const make = Effect.gen(function* () {
  const client = HttpClient.withScope(yield* HttpClient.HttpClient);
  const cooldowns = { locate: Provider.makeCooldown(), forecast: Provider.makeCooldown() };
  const { measure, startReporting } = Provider.makeReadMetrics<"locate" | "forecast">({
    prefix: "open_meteo",
    report: "Open-Meteo metrics",
    intervalSetting: "OPEN_METEO_METRICS_LOG_INTERVAL_MS",
  });
  yield* startReporting;

  function read<S extends Schema.ConstraintDecoder<unknown, never>>(
    input: ReadInput<S>,
  ): Effect.Effect<S["Type"], OpenMeteoError> {
    return Provider.read({
      ...input,
      cooldown: cooldowns[input.operation],
      measure,
      timeout: "4 seconds",
    }).pipe(Effect.mapError((cause) => new OpenMeteoError(cause)));
  }

  const locate = Effect.fn("OpenMeteo.locate")(function* (zip: string) {
    const { results } = yield* read({
      operation: "locate",
      schema: SearchLocationsResponse,
      request: client.get("https://geocoding-api.open-meteo.com/v1/search", {
        urlParams: { name: zip, countryCode: "US" },
      }),
    });
    const coordinates = results?.find(({ postcodes }) => postcodes?.includes(zip));
    if (coordinates?.latitude === undefined || coordinates.longitude === undefined)
      return yield* new OpenMeteoError({ reason: "location-not-found" });
    return { latitude: coordinates.latitude, longitude: coordinates.longitude };
  });

  const forecast = Effect.fn("OpenMeteo.forecast")((input: ForecastInput) => {
    const { coordinates, days } = input;
    return read({
      operation: "forecast",
      schema: GetV1ForecastResponse,
      request: client.get("https://api.open-meteo.com/v1/forecast", {
        urlParams: {
          ...coordinates,
          current: ["temperature_2m", "weather_code", "is_day"],
          hourly: ["temperature_2m", "relative_humidity_2m", "weather_code", "is_day"],
          daily: ["temperature_2m_max", "temperature_2m_min", "weather_code"],
          temperature_unit: "fahrenheit",
          timezone: "auto",
          timeformat: "unixtime",
          past_hours: 5,
          forecast_hours: 14,
          forecast_days: days,
        },
      }),
    });
  });
  return { locate, forecast } satisfies OpenMeteoShape;
});

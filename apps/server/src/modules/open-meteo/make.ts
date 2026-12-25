import { Effect, type Schema } from "effect";
import { HttpClient, HttpClientResponse } from "effect/http";
import { makeProviderCooldown } from "../../lib/provider-cooldown";
import { classifyProviderFailure } from "../../lib/provider-failure";
import { ProviderReadMetrics } from "../../lib/provider-read-metrics";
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

export const make = Effect.gen(function* () {
  const client = HttpClient.withScope(yield* HttpClient.HttpClient);
  const cooldowns = { locate: makeProviderCooldown(), forecast: makeProviderCooldown() };
  const { measure, startReporting } = ProviderReadMetrics.make<"locate" | "forecast">({
    prefix: "open_meteo",
    report: "Open-Meteo metrics",
    intervalSetting: "OPEN_METEO_METRICS_LOG_INTERVAL_MS",
  });
  yield* startReporting;

  function read<S extends Schema.ConstraintDecoder<unknown, never>>(
    operation: "locate" | "forecast",
    schema: S,
    request: ReturnType<typeof client.get>,
  ): Effect.Effect<S["Type"], OpenMeteoError> {
    const cooldown = cooldowns[operation];
    const measured = measure({
      operation,
      request: (recordStatus) =>
        request.pipe(
          Effect.tap(({ status }) => recordStatus(status)),
          Effect.tap(cooldown.observe),
          Effect.flatMap(HttpClientResponse.filterStatusOk),
          Effect.flatMap(HttpClientResponse.schemaBodyJson(schema)),
          Effect.scoped,
          Effect.timeout("4 seconds"),
          Effect.provideService(HttpClient.TracerDisabledWhen, () => true),
        ),
    }).pipe(Effect.mapError(classifyProviderFailure));
    return cooldown.check.pipe(
      Effect.andThen(measured),
      Effect.mapError((cause) => new OpenMeteoError(cause)),
    );
  }

  const locate = Effect.fn("OpenMeteo.locate")(function* (zip: string) {
    const { results } = yield* read(
      "locate",
      SearchLocationsResponse,
      client.get("https://geocoding-api.open-meteo.com/v1/search", {
        urlParams: { name: zip, countryCode: "US" },
      }),
    );
    const coordinates = results?.find(({ postcodes }) => postcodes?.includes(zip));
    if (coordinates?.latitude === undefined || coordinates.longitude === undefined)
      return yield* new OpenMeteoError({ reason: "location-not-found" });
    return { latitude: coordinates.latitude, longitude: coordinates.longitude };
  });

  const forecast = Effect.fn("OpenMeteo.forecast")((input: ForecastInput) => {
    const { coordinates, days } = input;
    return read(
      "forecast",
      GetV1ForecastResponse,
      client.get("https://api.open-meteo.com/v1/forecast", {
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
    );
  });
  return { locate, forecast } satisfies OpenMeteoShape;
});

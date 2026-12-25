import { Effect, Schema } from "effect";
import { HttpClient, HttpClientResponse } from "effect/http";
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

interface RequestFailure {
  readonly _tag: string;
}

function classifyError(cause: RequestFailure) {
  return new OpenMeteoError({
    reason: Schema.isSchemaError(cause)
      ? "invalid-response"
      : cause._tag === "TimeoutError"
        ? "timeout"
        : "http",
  });
}

export const make = Effect.gen(function* () {
  const client = (yield* HttpClient.HttpClient).pipe(
    HttpClient.withScope,
    HttpClient.filterStatusOk,
  );
  const locate = Effect.fn("OpenMeteo.locate")(function* (zip: string) {
    const { results } = yield* client
      .get("https://geocoding-api.open-meteo.com/v1/search", {
        urlParams: { name: zip, countryCode: "US" },
      })
      .pipe(
        Effect.flatMap(HttpClientResponse.schemaBodyJson(SearchLocationsResponse)),
        Effect.scoped,
        Effect.timeout("4 seconds"),
        Effect.mapError(classifyError),
      );
    const coordinates = results?.find(({ postcodes }) => postcodes?.includes(zip));
    if (coordinates?.latitude === undefined || coordinates.longitude === undefined)
      return yield* new OpenMeteoError({ reason: "location-not-found" });
    return { latitude: coordinates.latitude, longitude: coordinates.longitude };
  });

  const forecast = Effect.fn("OpenMeteo.forecast")(
    (input: ForecastInput) => {
      const { coordinates, days } = input;
      return client.get("https://api.open-meteo.com/v1/forecast", {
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
      });
    },
    Effect.flatMap(HttpClientResponse.schemaBodyJson(GetV1ForecastResponse)),
    Effect.scoped,
    Effect.timeout("4 seconds"),
    Effect.mapError(classifyError),
  );
  return { locate, forecast } satisfies OpenMeteoShape;
});

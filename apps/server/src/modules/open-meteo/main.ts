import { Context, Effect, Layer, Schema } from "effect";
import { FetchHttpClient, HttpClient, HttpClientResponse } from "effect/http";
import { OpenMeteoError } from "./errors";
import { GetV1ForecastResponse } from "./forecast.generated";
import { SearchLocationsResponse } from "./geocoding.generated";

export { OpenMeteoError } from "./errors";

export type Forecast = typeof GetV1ForecastResponse.Type;

interface Coordinates {
  readonly latitude: number;
  readonly longitude: number;
}

function classifyError(cause: { readonly _tag: string }) {
  return new OpenMeteoError({
    reason: Schema.isSchemaError(cause)
      ? "invalid-response"
      : cause._tag === "TimeoutError"
        ? "timeout"
        : "http",
  });
}

export class OpenMeteo extends Context.Service<
  OpenMeteo,
  {
    locate(zip: string): Effect.Effect<Coordinates, OpenMeteoError>;
    forecast(coordinates: Coordinates, days: number): Effect.Effect<Forecast, OpenMeteoError>;
  }
>()("@homescreen/server/open-meteo/main/OpenMeteo") {
  static readonly layer = Layer.effect(
    OpenMeteo,
    Effect.gen(function* () {
      const client = HttpClient.filterStatusOk(yield* HttpClient.HttpClient);
      const locate = Effect.fn("OpenMeteo.locate")(function* (zip: string) {
        const { results } = yield* client
          .get("https://geocoding-api.open-meteo.com/v1/search", {
            urlParams: { name: zip, countryCode: "US" },
          })
          .pipe(
            Effect.flatMap(HttpClientResponse.schemaBodyJson(SearchLocationsResponse)),
            Effect.timeout("4 seconds"),
            Effect.mapError(classifyError),
          );
        const coordinates = results?.find(({ postcodes }) => postcodes?.includes(zip));
        if (coordinates?.latitude === undefined || coordinates.longitude === undefined)
          return yield* new OpenMeteoError({ reason: "location-not-found" });
        return { latitude: coordinates.latitude, longitude: coordinates.longitude };
      });

      const forecast = Effect.fn("OpenMeteo.forecast")(
        (coordinates: Coordinates, days: number) =>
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
        Effect.flatMap(HttpClientResponse.schemaBodyJson(GetV1ForecastResponse)),
        Effect.timeout("4 seconds"),
        Effect.mapError(classifyError),
      );
      return OpenMeteo.of({ locate, forecast });
    }),
  ).pipe(Layer.provide(FetchHttpClient.layer));
}

import { Cache, Config, Effect, Exit, Match, Option, Schema } from "effect";
import { WeatherOutput } from "@homescreen/contracts/media/main";
import { OpenMeteo } from "../open-meteo/main";
import { WeatherError } from "./errors";
import type { WeatherShape } from "./main";
import { forecastDays, normalize } from "./normalize";

const Zip = Schema.Trim.check(Schema.isPattern(/^\d{5}$/));

export const make = Effect.gen(function* () {
  const openMeteo = yield* OpenMeteo;
  const configured = yield* Config.option(Config.String("ZIP_CODE"));
  const disabled = { read: Effect.succeed({ weather: null }) } satisfies WeatherShape;
  if (Option.isNone(configured) || configured.value === "") return disabled;
  const zip = yield* Schema.decodeEffect(Zip)(configured.value).pipe(Effect.option);
  if (Option.isNone(zip)) {
    yield* Effect.logWarning("Invalid ZIP_CODE; weather is disabled");
    return disabled;
  }

  const lookup = Effect.fn("Weather.lookup")(
    function* (zip: string) {
      const coordinates = yield* openMeteo.locate(zip);
      const forecast = yield* openMeteo.forecast({ coordinates, days: forecastDays });
      const weather = normalize(forecast);
      if (!weather) return yield* new WeatherError({ reason: "incomplete-current" });
      return yield* Schema.decodeEffect(WeatherOutput)({ weather });
    },
    Effect.mapError((error) =>
      Match.valueTags(error, {
        "Weather.WeatherError": (failure) => failure,
        "OpenMeteo.OpenMeteoError": ({ reason, status }) => new WeatherError({ reason, status }),
        SchemaError: () => new WeatherError({ reason: "invalid-response" }),
      }),
    ),
  );
  const readings = yield* Cache.makeWith(lookup, {
    capacity: 1,
    timeToLive: (exit) => (Exit.isSuccess(exit) ? "10 minutes" : "0 seconds"),
  });
  return { read: Cache.get(readings, zip.value) } satisfies WeatherShape;
});

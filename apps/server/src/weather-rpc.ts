import { WeatherUnavailable } from "@homescreen/contracts/media/main";
import { Effect } from "effect";
import type { Weather } from "./modules/weather/main";

export function readWeatherRpc(weather: Weather["Service"]) {
  return weather.read.pipe(
    Effect.tapError((error) => Effect.logWarning("Weather unavailable", error.reason)),
    Effect.mapError(() => new WeatherUnavailable()),
    Effect.catchDefect(
      Effect.fnUntraced(function* () {
        yield* Effect.logError("Weather unavailable: defect");
        return yield* new WeatherUnavailable();
      }),
    ),
  );
}

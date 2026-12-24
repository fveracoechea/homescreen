import { Context, Layer } from "effect";
import type { Effect } from "effect";
import type { WeatherOutput } from "@homescreen/contracts/media/main";
import { OpenMeteo } from "../open-meteo/main";
import type { WeatherError } from "./errors";
import { make } from "./make";

export { WeatherError } from "./errors";

export interface WeatherShape {
  readonly read: Effect.Effect<typeof WeatherOutput.Type, WeatherError>;
}

export class Weather extends Context.Service<Weather, WeatherShape>()(
  "homescreen/modules/weather/Weather",
) {
  static readonly layerNoDeps = Layer.effect(this, make);
  static readonly layer = this.layerNoDeps.pipe(Layer.provide(OpenMeteo.layer));
}

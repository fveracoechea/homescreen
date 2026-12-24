import { Context, Layer } from "effect";
import type { Effect } from "effect";
import { FetchHttpClient } from "effect/http";
import type { OpenMeteoError } from "./errors";
import { make, type Coordinates, type Forecast, type ForecastInput } from "./make";

export { OpenMeteoError } from "./errors";

export type { Coordinates, Forecast, ForecastInput } from "./make";

export interface OpenMeteoShape {
  readonly locate: (zip: string) => Effect.Effect<Coordinates, OpenMeteoError>;
  readonly forecast: (input: ForecastInput) => Effect.Effect<Forecast, OpenMeteoError>;
}

export class OpenMeteo extends Context.Service<OpenMeteo, OpenMeteoShape>()(
  "homescreen/modules/open-meteo/OpenMeteo",
) {
  static readonly layer = Layer.effect(this, make).pipe(Layer.provide(FetchHttpClient.layer));
}

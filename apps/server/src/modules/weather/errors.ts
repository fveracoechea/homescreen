import { Schema } from "effect";
import { providerFailureReasons, providerStatus } from "../../lib/provider-failure";

export class WeatherError extends Schema.TaggedError<
  WeatherError,
  { readonly brand: unique symbol }
>()("Weather.WeatherError", {
  reason: Schema.Literals([...providerFailureReasons, "location-not-found", "incomplete-current"]),
  status: providerStatus,
}) {}

import { Schema } from "effect";
import { ProviderFailureReason, ProviderStatus } from "../provider/main";

export class WeatherError extends Schema.TaggedError<
  WeatherError,
  { readonly brand: unique symbol }
>()("Weather.WeatherError", {
  reason: Schema.Literals([
    ...ProviderFailureReason.literals,
    "location-not-found",
    "incomplete-current",
  ]),
  status: ProviderStatus,
}) {}

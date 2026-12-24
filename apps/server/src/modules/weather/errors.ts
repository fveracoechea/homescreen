import { Schema } from "effect";

export class WeatherError extends Schema.TaggedError<
  WeatherError,
  { readonly brand: unique symbol }
>()("Weather.WeatherError", {
  reason: Schema.Literals([
    "http",
    "timeout",
    "invalid-response",
    "location-not-found",
    "incomplete-current",
  ]),
}) {}

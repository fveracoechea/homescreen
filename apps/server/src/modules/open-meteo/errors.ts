import { Schema } from "effect";
import { providerFailureReasons, providerStatus } from "../../lib/provider-failure";

export class OpenMeteoError extends Schema.TaggedError<
  OpenMeteoError,
  { readonly brand: unique symbol }
>()("OpenMeteo.OpenMeteoError", {
  reason: Schema.Literals([...providerFailureReasons, "location-not-found"]),
  status: providerStatus,
}) {}

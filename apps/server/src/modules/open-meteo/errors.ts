import { Schema } from "effect";
import { ProviderFailureReason, ProviderStatus } from "../provider/main";

export class OpenMeteoError extends Schema.TaggedError<
  OpenMeteoError,
  { readonly brand: unique symbol }
>()("OpenMeteo.OpenMeteoError", {
  reason: Schema.Literals([...ProviderFailureReason.literals, "location-not-found"]),
  status: ProviderStatus,
}) {}

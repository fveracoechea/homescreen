import { Schema } from "effect";

export const ProviderFailureReason = Schema.Literals([
  "invalid-response",
  "provider-rejection",
  "http-client",
  "timeout",
  "provider-cooldown",
]);

export const ProviderStatus = Schema.optional(Schema.Int);

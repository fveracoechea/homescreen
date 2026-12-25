import { type Cause, Schema } from "effect";
import type { HttpClientError } from "effect/http";

export const providerFailureReasons = [
  "invalid-response",
  "provider-rejection",
  "http-client",
  "timeout",
] as const;

export const providerStatus = Schema.optional(Schema.Int);

interface ProviderFailure {
  readonly reason: (typeof providerFailureReasons)[number];
  readonly status?: number;
}

export function classifyProviderFailure(
  error: Schema.SchemaError | HttpClientError.HttpClientError | Cause.TimeoutError,
): ProviderFailure {
  if (Schema.isSchemaError(error)) return { reason: "invalid-response" };
  if (error._tag === "TimeoutError") return { reason: "timeout" };

  switch (error.reason._tag) {
    case "StatusCodeError":
      return { reason: "provider-rejection", status: error.reason.response.status };
    case "DecodeError":
    case "EmptyBodyError":
      return { reason: "invalid-response" };
    case "EncodeError":
    case "InvalidUrlError":
    case "TransportError":
      return { reason: "http-client" };
  }
}

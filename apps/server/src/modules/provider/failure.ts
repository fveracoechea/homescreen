import { type Cause, Schema } from "effect";
import type { HttpClientError } from "effect/http";
import type { ProviderFailureReason } from "./schemas";

export interface ProviderFailure {
  readonly reason: Exclude<typeof ProviderFailureReason.Type, "provider-cooldown">;
  readonly status?: number;
}

export function classifyProviderFailure(
  error: Schema.SchemaError | HttpClientError.HttpClientError | Cause.TimeoutError,
): ProviderFailure | undefined {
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
      return undefined;
    case "TransportError":
      return { reason: "http-client" };
  }
}

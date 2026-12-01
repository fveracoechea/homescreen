import { ByteSize, Effect, Result, Schema } from "effect";
import { HttpServerRequest, HttpServerResponse } from "effect/http";
import { MediaRpcs } from "@homescreen/contracts/media/main";

const RequestBody = Schema.fromJsonString(
  Schema.TaggedStruct("Request", {
    id: Schema.Union([
      Schema.Int.check(Schema.isGreaterThanOrEqualTo(0)),
      Schema.String.check(Schema.isPattern(/^\d{1,16}$/)),
    ]),
    tag: Schema.String,
    payload: Schema.Unknown,
    headers: Schema.Tuple([]),
    traceId: Schema.optionalKey(Schema.String),
    spanId: Schema.optionalKey(Schema.String),
    sampled: Schema.optionalKey(Schema.Boolean),
  }),
);
const strict = { onExcessProperty: "error" } as const;
const decodeRequest = Schema.decodeUnknownOption(RequestBody, strict);
const decodePayload = new Map(
  Array.from(MediaRpcs.requests, ([tag, rpc]) => [
    tag,
    Schema.decodeUnknownOption(rpc.payloadSchema, strict),
  ]),
);

const oversized = HttpServerResponse.jsonUnsafe(
  { error: "RPC body is too large" },
  { status: 413 },
);
const invalid = HttpServerResponse.jsonUnsafe({ error: "Invalid RPC request" }, { status: 400 });
const unsupported = HttpServerResponse.jsonUnsafe({ error: "Expected JSON" }, { status: 415 });

export const admitRpc = Effect.fnUntraced(
  function* <R>(handle: Effect.Effect<HttpServerResponse.HttpServerResponse, never, R>) {
    const request = yield* HttpServerRequest.HttpServerRequest;
    if (Number(request.headers["content-length"]) > MediaRpcs.maxBodySize) return oversized;
    const type = request.headers["content-type"]?.split(";", 1)[0]?.trim().toLowerCase();
    if (type !== "application/json") return unsupported;

    const body = yield* Effect.result(request.text);
    if (Result.isFailure(body)) {
      const { reason } = body.failure;
      return reason._tag === "RequestParseError" && reason.reason === "BodyTooLarge"
        ? oversized
        : invalid;
    }
    const message = decodeRequest(body.success);
    if (
      message._tag === "None" ||
      decodePayload.get(message.value.tag)?.(message.value.payload)._tag !== "Some"
    )
      return invalid;
    return yield* handle;
  },
  // @effect-diagnostics-next-line unstableApiUsage:off
  Effect.provideService(HttpServerRequest.MaxBodySize, ByteSize.bytes(MediaRpcs.maxBodySize)),
);

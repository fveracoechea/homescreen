import { Schema } from "effect";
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

export async function admitRpc(request: Request, handler: (request: Request) => Promise<Response>) {
  const type = request.headers.get("content-type")?.split(";", 1)[0]?.trim().toLowerCase();
  if (type !== "application/json")
    return Response.json({ error: "Expected JSON" }, { status: 415 });
  const body = await request.text();
  const message = decodeRequest(body);
  if (
    message._tag === "None" ||
    decodePayload.get(message.value.tag)?.(message.value.payload)._tag !== "Some"
  )
    return Response.json({ error: "Invalid RPC request" }, { status: 400 });
  return handler(new Request(request, { method: "POST", body }));
}

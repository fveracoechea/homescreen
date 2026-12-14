import { Schema } from "effect";
import { ShowInput } from "@homescreen/contracts/media/main";

const decodeShowRequest = Schema.decodeUnknownOption(
  Schema.Struct({
    id: Schema.Union([Schema.Int, Schema.String]),
    tag: Schema.Literal("Show"),
    payload: ShowInput,
  }),
);

export async function showRpcResponse(
  request: Request,
  lookup: (payload: typeof ShowInput.Type) => unknown,
) {
  if (request.method !== "POST" || new URL(request.url).pathname !== "/media/rpc") return;
  const message = decodeShowRequest(await request.clone().json());
  if (message._tag === "None") return;
  const { id: requestId, payload } = message.value;
  const value = lookup(payload);
  const exit =
    value === undefined
      ? {
          _tag: "Failure",
          cause: [{ _tag: "Fail", error: { _tag: "MediaNotFound", id: payload.id } }],
        }
      : { _tag: "Success", value };
  return Response.json([{ _tag: "Exit", requestId, exit }]);
}

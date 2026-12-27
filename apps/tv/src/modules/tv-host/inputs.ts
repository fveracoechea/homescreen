import { Effect, Queue, Schema, Stream } from "effect";
import { TvHostError } from "./errors";
import type { BridgeConstructor, HomeInfo } from "./native";

const inputSchema = Schema.Struct({
  inputId: Schema.NonEmptyString,
  id: Schema.NonEmptyString,
  label: Schema.optionalKey(Schema.String),
  connected: Schema.optionalKey(Schema.Boolean),
  activate: Schema.optionalKey(Schema.Boolean),
  signal: Schema.optionalKey(Schema.Boolean),
  params: Schema.Record(Schema.String, Schema.Json),
});
export type HdmiInput = typeof inputSchema.Type;

const decodeInputs = Schema.decodeUnknownEffect(Schema.Array(inputSchema));

type Reply = Record<string, unknown>;
interface InputDiscovery {
  Bridge: BridgeConstructor;
  homeInfo: Effect.Effect<HomeInfo, TvHostError>;
  decodeReply: (message: string) => Effect.Effect<Reply, TvHostError>;
  failure: (reply: Reply) => TvHostError;
}

export function watchInputs(options: InputDiscovery) {
  const { Bridge, homeInfo, decodeReply, failure } = options;
  return Stream.unwrap(
    Effect.gen(function* () {
      const { apiVersion, root, permitted } = yield* homeInfo;
      if ((apiVersion ?? 0) < 2)
        return yield* new TvHostError({ reason: "HomeChooserApiUnsupported" });
      if (root === false || permitted === false)
        return yield* new TvHostError({ reason: "RequestDenied" });

      const queue = yield* Queue.unbounded<string>();
      const bridge = yield* Effect.acquireRelease(
        Effect.try({
          try: () => new Bridge(),
          catch: () => new TvHostError({ reason: "BridgeFailed" }),
        }),
        (connection) =>
          Effect.try({
            try: () => {
              connection.onservicecallback = () => {};
              connection.cancel();
            },
            catch: () => undefined,
          }).pipe(Effect.ignore),
      );
      yield* Effect.try({
        try: () => {
          bridge.onservicecallback = (reply) => {
            Queue.offerUnsafe(queue, reply);
          };
          bridge.call("luna://org.webosbrew.homechooser.service/listInputs", '{"subscribe":true}');
        },
        catch: () => new TvHostError({ reason: "BridgeFailed" }),
      });
      const first = yield* Queue.take(queue).pipe(
        Effect.timeoutOrElse({
          duration: "70 seconds",
          orElse: () => Effect.fail(new TvHostError({ reason: "TimedOut" })),
        }),
      );
      return Stream.concat(Stream.make(first), Stream.fromQueue(queue)).pipe(
        Stream.mapEffect(decodeReply),
        Stream.takeUntil((reply) => reply.subscribed !== true || reply.returnValue !== true),
        Stream.mapEffect((reply) =>
          reply.returnValue === true
            ? decodeInputs(reply.inputs).pipe(
                Effect.mapError(() => new TvHostError({ reason: "InvalidResponse" })),
                Effect.map((inputs) =>
                  inputs.filter((input) => input.id !== "com.webos.app.livetv"),
                ),
              )
            : Effect.fail(
                reply.errorCode === "timeout" && reply.returnValue === false
                  ? new TvHostError({ reason: "TimedOut" })
                  : failure(reply),
              ),
        ),
      );
    }),
  );
}

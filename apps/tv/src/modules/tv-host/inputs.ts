import { Effect, Schema, Stream } from "effect";
import { homeChooserFailure, TvHostError } from "./errors";
import type { HomeInfo } from "./native";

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

interface InputRequest {
  uri: string;
  parameters: { subscribe: true };
}

interface InputDiscovery {
  homeInfo: Effect.Effect<HomeInfo, TvHostError>;
  subscribe: (input: InputRequest) => Stream.Stream<Record<string, unknown>, TvHostError>;
}

export function watchInputs(options: InputDiscovery) {
  const { homeInfo, subscribe } = options;
  return Stream.unwrap(
    Effect.gen(function* () {
      const { apiVersion, root, permitted } = yield* homeInfo;
      if ((apiVersion ?? 0) < 2)
        return yield* new TvHostError({ reason: "HomeChooserApiUnsupported" });
      if (root === false || permitted === false)
        return yield* new TvHostError({ reason: "RequestDenied" });

      return subscribe({
        uri: "luna://org.webosbrew.homechooser.service/listInputs",
        parameters: { subscribe: true },
      }).pipe(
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
                  : homeChooserFailure(reply),
              ),
        ),
      );
    }),
  );
}

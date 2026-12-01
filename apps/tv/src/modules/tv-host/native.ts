import { Effect, Schema } from "effect";
import { TvHostError } from "./errors";

interface ServiceBridge {
  onservicecallback: (message: string) => void;
  call(uri: string, parameters: string): void;
  cancel(): void;
}

export type BridgeConstructor = new () => ServiceBridge;

const decodeReply = Schema.decodeUnknownEffect(
  Schema.fromJsonString(
    Schema.Struct({
      returnValue: Schema.Unknown,
      errorCode: Schema.optionalKey(Schema.Unknown),
      exist: Schema.optionalKey(Schema.Unknown),
    }),
  ),
);
const decodeInstallation = Schema.decodeUnknownEffect(Schema.Boolean);

function serviceFailure(code: unknown): TvHostError {
  switch (code) {
    case -101:
      return new TvHostError({ reason: "AppNotFound" });
    case -102:
      return new TvHostError({ reason: "AppLocked" });
    case -103:
    case -104:
      return new TvHostError({ reason: "SecurityRestricted" });
    case -106:
      return new TvHostError({ reason: "UnsupportedAppType" });
    default:
      return new TvHostError({ reason: "RequestDenied" });
  }
}

export function nativeCheck(Bridge: BridgeConstructor) {
  return Effect.fn("TvHost.check")(
    function* (appId: string) {
      const message = yield* Effect.acquireUseRelease(
        Effect.try({
          try: () => new Bridge(),
          catch: () => new TvHostError({ reason: "BridgeFailed" }),
        }),
        (bridge) =>
          Effect.callback<string, TvHostError>((resume) => {
            try {
              bridge.onservicecallback = (reply) => resume(Effect.succeed(reply));
              bridge.call(
                "luna://com.webos.applicationManager/getAppLoadStatus",
                JSON.stringify({ appId }),
              );
            } catch {
              resume(Effect.fail(new TvHostError({ reason: "BridgeFailed" })));
            }
          }),
        (bridge) =>
          Effect.try({
            try: () => {
              try {
                bridge.onservicecallback = () => {};
              } finally {
                bridge.cancel();
              }
            },
            catch: () => undefined,
          }).pipe(Effect.ignore),
      );
      const reply = yield* decodeReply(message).pipe(
        Effect.mapError(() => new TvHostError({ reason: "InvalidResponse" })),
      );
      if (reply.returnValue !== true || (reply.errorCode !== undefined && reply.errorCode !== 0)) {
        return yield* serviceFailure(reply.errorCode);
      }
      const installed = yield* decodeInstallation(reply.exist).pipe(
        Effect.mapError(() => new TvHostError({ reason: "InvalidInstallationStatus" })),
      );
      return installed ? "installed" : "missing";
    },
    Effect.timeoutOrElse({
      duration: "5 seconds",
      orElse: () => Effect.fail(new TvHostError({ reason: "TimedOut" })),
    }),
  );
}

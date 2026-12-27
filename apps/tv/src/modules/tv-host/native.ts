import { Effect, Schema, type Duration } from "effect";
import { TvHostError } from "./errors";
import { watchInputs } from "./inputs";
import type { AllSettingsDestination, TvHostShape } from "./main";

interface ServiceBridge {
  onservicecallback: (message: string) => void;
  call(uri: string, parameters: string): void;
  cancel(): void;
}

export type BridgeConstructor = new () => ServiceBridge;

export interface LaunchTarget {
  appId: string;
  params?: Readonly<Record<string, Schema.Json>>;
}

const decodeReply = Schema.decodeUnknownEffect(
  Schema.fromJsonString(
    Schema.StructWithRest(Schema.Struct({ returnValue: Schema.Unknown }), [
      Schema.Record(Schema.String, Schema.Unknown),
    ]),
  ),
);
const decodeInstallation = Schema.decodeUnknownEffect(Schema.Boolean);
const homeInfoSchema = Schema.Struct({
  apiVersion: Schema.optionalKey(Schema.Int),
  root: Schema.optionalKey(Schema.Boolean),
  permitted: Schema.optionalKey(Schema.Boolean),
  isSelectedHome: Schema.optionalKey(Schema.Boolean),
});
const decodeHomeInfo = Schema.decodeUnknownEffect(homeInfoSchema);
export type HomeInfo = typeof homeInfoSchema.Type;

const applicationManager = "luna://com.webos.applicationManager";
const allSettingsAppId = "com.palm.app.settings";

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

interface RequestInput {
  uri: string;
  parameters: object;
}

function nativeRequest(Bridge: BridgeConstructor, duration: Duration.Input) {
  return Effect.fnUntraced(
    function* (input: RequestInput) {
      const { uri, parameters } = input;
      const message = yield* Effect.acquireUseRelease(
        Effect.try({
          try: () => new Bridge(),
          catch: () => new TvHostError({ reason: "BridgeFailed" }),
        }),
        (bridge) =>
          Effect.callback<string, TvHostError>((resume) => {
            try {
              bridge.onservicecallback = (reply) => resume(Effect.succeed(reply));
              bridge.call(uri, JSON.stringify(parameters));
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
      return yield* decodeReply(message).pipe(
        Effect.mapError(() => new TvHostError({ reason: "InvalidResponse" })),
      );
    },
    Effect.timeoutOrElse({
      duration,
      orElse: () => Effect.fail(new TvHostError({ reason: "TimedOut" })),
    }),
  );
}

function homeChooserFailure(reply: Record<string, unknown>) {
  const { returnValue, errorCode, errorText } = reply;
  if (returnValue !== false) return new TvHostError({ reason: "InvalidResponse" });
  const details = typeof errorText === "string" ? errorText : "";
  if (errorCode === "ServiceUnknown" || /serviceunknown|service does not exist/i.test(details))
    return new TvHostError({ reason: "HomeChooserMissing" });
  if (errorCode === "UnknownMethod" || /unknown method|method does not exist/i.test(details))
    return new TvHostError({ reason: "HomeChooserApiUnsupported" });
  return new TvHostError({ reason: "RequestDenied" });
}

export function nativeOperations(Bridge: BridgeConstructor) {
  const request = nativeRequest(Bridge, "5 seconds");
  const requestHomeChooser = nativeRequest(Bridge, "70 seconds");
  const requestAppManager = Effect.fnUntraced(function* (input: RequestInput) {
    const reply = yield* request(input);
    if (reply.returnValue !== true || (reply.errorCode !== undefined && reply.errorCode !== 0))
      return yield* serviceFailure(reply.errorCode);
    return reply;
  });
  const check = Effect.fn("TvHost.check")(function* (appId: string) {
    const reply = yield* requestAppManager({
      uri: `${applicationManager}/getAppLoadStatus`,
      parameters: { appId },
    });
    const installed = yield* decodeInstallation(reply.exist).pipe(
      Effect.mapError(() => new TvHostError({ reason: "InvalidInstallationStatus" })),
    );
    return installed ? "installed" : "missing";
  });
  const launch = Effect.fn("TvHost.launch")(function* (target: LaunchTarget) {
    const { appId, params } = target;
    yield* requestAppManager({
      uri: `${applicationManager}/launch`,
      parameters: { id: appId, params },
    });
  });
  const homeInfo = Effect.gen(function* () {
    const reply = yield* requestHomeChooser({
      uri: "luna://org.webosbrew.homechooser.service/getInfo",
      parameters: {},
    });
    if (reply.returnValue !== true) return yield* homeChooserFailure(reply);
    return yield* decodeHomeInfo(reply).pipe(
      Effect.mapError(() => new TvHostError({ reason: "InvalidResponse" })),
    );
  }).pipe(Effect.withSpan("TvHost.homeInfo"));
  const inputs = watchInputs({
    Bridge,
    homeInfo,
    decodeReply: (reply) =>
      decodeReply(reply).pipe(
        Effect.mapError(() => new TvHostError({ reason: "InvalidResponse" })),
      ),
    failure: homeChooserFailure,
  });
  const openInputPicker = requestAppManager({
    uri: "luna://com.webos.surfacemanager/showInputPicker",
    parameters: {},
  }).pipe(Effect.asVoid);
  const allSettingsDestination = check(allSettingsAppId).pipe(
    Effect.map((status): AllSettingsDestination =>
      status === "installed" ? "allSettings" : "remoteInstructions",
    ),
    Effect.orElseSucceed((): AllSettingsDestination => "remoteInstructions"),
    Effect.withSpan("TvHost.allSettingsDestination"),
  );
  const openAllSettings = launch({ appId: allSettingsAppId });
  return {
    check,
    launch,
    homeInfo,
    inputs,
    openInputPicker,
    allSettingsDestination,
    openAllSettings,
  } satisfies TvHostShape;
}

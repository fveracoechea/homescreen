import { Deferred, Effect, Queue, Schema, Stream, type Duration } from "effect";
import { homeChooserFailure, TvHostError } from "./errors";
import { watchInputs } from "./inputs";
import type { AllSettingsDestination, TvHostShape } from "./main";
import { installedApps, readAppIcons } from "./apps";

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

export interface RequestInput {
  uri: string;
  parameters: object;
}

function acquireBridge(Bridge: BridgeConstructor) {
  return Effect.try({
    try: () => new Bridge(),
    catch: () => new TvHostError({ reason: "BridgeFailed" }),
  });
}

function cancelBridge(bridge: ServiceBridge) {
  return Effect.try({
    try: () => {
      try {
        bridge.onservicecallback = () => {};
      } finally {
        bridge.cancel();
      }
    },
    catch: () => undefined,
  }).pipe(Effect.ignore);
}

function parseReply(message: string) {
  return decodeReply(message).pipe(
    Effect.mapError(() => new TvHostError({ reason: "InvalidResponse" })),
  );
}

function nativeRequest(Bridge: BridgeConstructor, duration: Duration.Input) {
  return Effect.fnUntraced(
    function* (input: RequestInput) {
      const { uri, parameters } = input;
      const message = yield* Effect.acquireUseRelease(
        acquireBridge(Bridge),
        (bridge) =>
          Effect.callback<string, TvHostError>((resume) => {
            try {
              bridge.onservicecallback = (reply) => resume(Effect.succeed(reply));
              bridge.call(uri, JSON.stringify(parameters));
            } catch {
              resume(Effect.fail(new TvHostError({ reason: "BridgeFailed" })));
            }
          }),
        cancelBridge,
      );
      return yield* parseReply(message);
    },
    Effect.timeoutOrElse({
      duration,
      orElse: () => Effect.fail(new TvHostError({ reason: "TimedOut" })),
    }),
  );
}

function nativeSubscription(Bridge: BridgeConstructor, input: RequestInput) {
  return Stream.callback<string, TvHostError>(
    (queue) =>
      Effect.gen(function* () {
        const bridge = yield* Effect.acquireRelease(acquireBridge(Bridge), cancelBridge);
        const firstReply = yield* Deferred.make<void>();
        yield* Effect.try({
          try: () => {
            bridge.onservicecallback = (message) => {
              Queue.offerUnsafe(queue, message);
              Deferred.doneUnsafe(firstReply, Effect.void);
            };
            bridge.call(input.uri, JSON.stringify(input.parameters));
          },
          catch: () => new TvHostError({ reason: "BridgeFailed" }),
        });
        yield* Deferred.await(firstReply).pipe(
          Effect.timeoutOrElse({
            duration: "70 seconds",
            orElse: () => Effect.fail(new TvHostError({ reason: "TimedOut" })),
          }),
        );
      }),
    { bufferSize: 8, strategy: "sliding" },
  ).pipe(
    Stream.mapEffect(parseReply),
    Stream.takeUntil((reply) => reply.subscribed !== true),
  );
}

export const nativeOperations = Effect.fnUntraced(function* (Bridge: BridgeConstructor) {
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
  const readHomeInfo = Effect.gen(function* () {
    const reply = yield* requestHomeChooser({
      uri: "luna://org.webosbrew.homechooser.service/getInfo",
      parameters: {},
    });
    if (reply.returnValue !== true) return yield* homeChooserFailure(reply);
    return yield* decodeHomeInfo(reply).pipe(
      Effect.mapError(() => new TvHostError({ reason: "InvalidResponse" })),
    );
  }).pipe(Effect.withSpan("TvHost.homeInfo"));
  const homeInfo = yield* Effect.cachedWithTTL(readHomeInfo, 0);
  const subscribe = (input: RequestInput) => nativeSubscription(Bridge, input);
  const inputs = watchInputs({ homeInfo, subscribe });
  const openInputPicker = requestAppManager({
    uri: "luna://com.webos.surfacemanager/showInputPicker",
    parameters: {},
  }).pipe(Effect.asVoid);
  const apps = installedApps({
    homeInfo,
    request: requestHomeChooser,
    subscribe,
  });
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
    apps,
    readIcons: readAppIcons(requestHomeChooser),
    allSettingsDestination,
    openAllSettings,
  } satisfies TvHostShape;
});

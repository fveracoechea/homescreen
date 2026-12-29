import { Context, Effect, Layer, Stream } from "effect";
import type { InstalledAppsSnapshot } from "./apps";
import type { IconRequest } from "./app-icons";
import { TvHostError } from "./errors";
import type { HdmiInput } from "./inputs";
import {
  nativeOperations,
  type BridgeConstructor,
  type HomeInfo,
  type LaunchTarget,
} from "./native";
import { demoOperations } from "./demo";

export { TvHostError } from "./errors";

export { HdmiInputId, LaunchAppId } from "./schemas";

export type { HomeInfo, LaunchTarget } from "./native";

export type { HdmiInput } from "./inputs";

export type { InstalledApp, InstalledAppsSnapshot } from "./apps";

export type { IconRequest } from "./app-icons";

export type AllSettingsDestination = "allSettings" | "remoteInstructions";

interface BrowserHost {
  location?: { search: string };
  PalmSystem?: unknown;
  PalmServiceBridge?: BridgeConstructor;
  WebOSServiceBridge?: BridgeConstructor;
}

const unsupportedHost = { kind: "unsupported", scope: "unsupported" } as const;

interface SelectInput {
  host: BrowserHost | undefined;
  allowDemo: boolean;
  mode?: "auto" | "demo" | "runtime";
}

export type HostSelection = ReturnType<typeof TvHost.select>;

export interface TvHostShape {
  readonly check: (appId: string) => Effect.Effect<"installed" | "missing", TvHostError>;
  readonly launch: (target: LaunchTarget) => Effect.Effect<void, TvHostError>;
  readonly homeInfo: Effect.Effect<HomeInfo, TvHostError>;
  readonly inputs: Stream.Stream<readonly HdmiInput[], TvHostError>;
  readonly openInputPicker: Effect.Effect<void, TvHostError>;
  readonly apps: Stream.Stream<InstalledAppsSnapshot, TvHostError>;
  readonly readIcons: (
    requests: readonly IconRequest[],
  ) => Effect.Effect<ReadonlyMap<string, string | null>>;
  readonly allSettingsDestination: Effect.Effect<AllSettingsDestination>;
  readonly openAllSettings: Effect.Effect<void, TvHostError>;
}

export class TvHost extends Context.Service<TvHost, TvHostShape>()(
  "homescreen/modules/tv-host/TvHost",
) {
  static layerNative(Bridge: BridgeConstructor) {
    return Layer.effect(this, nativeOperations(Bridge));
  }

  static layerDemo(mixed: boolean) {
    return Layer.succeed(this, demoOperations(mixed));
  }

  static readonly layerUnsupported = Layer.succeed(this, {
    check: () => Effect.fail(new TvHostError({ reason: "UnsupportedHost" })),
    launch: () => Effect.fail(new TvHostError({ reason: "UnsupportedHost" })),
    homeInfo: Effect.fail(new TvHostError({ reason: "UnsupportedHost" })),
    inputs: Stream.fail(new TvHostError({ reason: "UnsupportedHost" })),
    openInputPicker: Effect.fail(new TvHostError({ reason: "UnsupportedHost" })),
    apps: Stream.fail(new TvHostError({ reason: "UnsupportedHost" })),
    readIcons: () => Effect.succeed(new Map()),
    allSettingsDestination: Effect.succeed<AllSettingsDestination>("remoteInstructions"),
    openAllSettings: Effect.fail(new TvHostError({ reason: "UnsupportedHost" })),
  });

  static select(input: SelectInput) {
    const { host, allowDemo, mode = "auto" } = input;
    if (!host) return unsupportedHost;
    const { PalmSystem, PalmServiceBridge, WebOSServiceBridge } = host;
    const Bridge =
      typeof WebOSServiceBridge === "function" ? WebOSServiceBridge : PalmServiceBridge;
    if (
      mode !== "demo" &&
      PalmSystem !== null &&
      typeof PalmSystem === "object" &&
      typeof Bridge === "function"
    ) {
      return { kind: "native", scope: "webos-application-manager", Bridge } as const;
    }
    if (allowDemo && mode !== "runtime") {
      const mixed = new URLSearchParams(host.location?.search).get("launcherScenario") === "mixed";
      return { kind: "demo", scope: mixed ? "browser-demo-mixed" : "browser-demo", mixed } as const;
    }
    return unsupportedHost;
  }

  static layerFor(selection: HostSelection) {
    switch (selection.kind) {
      case "native":
        return TvHost.layerNative(selection.Bridge);
      case "demo":
        return TvHost.layerDemo(selection.mixed);
      case "unsupported":
        return TvHost.layerUnsupported;
    }
  }
}

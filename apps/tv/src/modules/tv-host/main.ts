import { Context, Effect, Layer } from "effect";
import { Env } from "../../env";
import { TvHostError } from "./errors";
import { nativeOperations, type BridgeConstructor, type LaunchTarget } from "./native";

export { TvHostError } from "./errors";

export type { LaunchTarget } from "./native";

interface BrowserHost {
  location?: { search: string };
  PalmSystem?: unknown;
  PalmServiceBridge?: BridgeConstructor;
}

const unsupportedHost = { kind: "unsupported", scope: "unsupported" } as const;

export type HostSelection = ReturnType<typeof TvHost.select>;

export class TvHost extends Context.Service<
  TvHost,
  {
    check(appId: string): Effect.Effect<"installed" | "missing", TvHostError>;
    launch(target: LaunchTarget): Effect.Effect<void, TvHostError>;
  }
>()("@homescreen/tv/tv-host/main/TvHost") {
  static layerNative(Bridge: BridgeConstructor) {
    return Layer.succeed(TvHost, nativeOperations(Bridge));
  }

  static layerDemo(mixed: boolean) {
    const check = Effect.fn("TvHost.check")(function* (appId: string) {
      if (mixed && appId === "spotify-beehive") {
        return yield* new TvHostError({ reason: "DemoCheckFailed" });
      }
      return mixed && (appId === "netflix" || appId === "com.tbsniller.smarttwitchwebostv")
        ? "missing"
        : "installed";
    });
    const launch = Effect.fn("TvHost.launch")(function* ({ appId }: LaunchTarget) {
      if (mixed && appId === "com.peacock.tv") {
        return yield* new TvHostError({ reason: "DemoLaunchFailed" });
      }
    });
    return Layer.succeed(TvHost, { check, launch });
  }

  static readonly layerUnsupported = Layer.succeed(TvHost, {
    check: () => Effect.fail(new TvHostError({ reason: "UnsupportedHost" })),
    launch: () => Effect.fail(new TvHostError({ reason: "UnsupportedHost" })),
  });

  static select(host: BrowserHost | undefined, mode: "auto" | "demo" | "runtime" = "auto") {
    if (!host) return unsupportedHost;
    const { PalmSystem, PalmServiceBridge: Bridge } = host;
    if (
      mode !== "demo" &&
      PalmSystem !== null &&
      typeof PalmSystem === "object" &&
      typeof Bridge === "function"
    ) {
      return { kind: "native", scope: "webos-application-manager", Bridge } as const;
    }
    if (Env.mode === "development" && mode !== "runtime") {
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

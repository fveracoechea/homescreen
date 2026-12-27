import { Effect, Stream } from "effect";
import { TvHostError } from "./errors";
import type { TvHostShape } from "./main";
import type { LaunchTarget } from "./native";

export function demoOperations(mixed: boolean) {
  const check = Effect.fn("TvHost.check")(function* (appId: string) {
    if (mixed && appId === "spotify-beehive") {
      return yield* new TvHostError({ reason: "DemoCheckFailed" });
    }
    return mixed && (appId === "netflix" || appId === "com.tbsniller.smarttwitchwebostv")
      ? "missing"
      : "installed";
  });
  const launch = Effect.fn("TvHost.launch")(function* (target: LaunchTarget) {
    if (mixed && target.appId === "com.peacock.tv") {
      return yield* new TvHostError({ reason: "DemoLaunchFailed" });
    }
  });
  const homeInfo = Effect.succeed({
    apiVersion: 3,
    root: true,
    permitted: true,
    isSelectedHome: false,
  });
  return {
    check,
    launch,
    homeInfo,
    apps: Stream.empty,
    allSettingsDestination: Effect.succeed("remoteInstructions"),
    openAllSettings: Effect.fail(new TvHostError({ reason: "UnsupportedHost" })),
  } satisfies TvHostShape;
}

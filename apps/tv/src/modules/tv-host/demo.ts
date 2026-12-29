import { Effect, Schema, Stream } from "effect";
import { TvHostError } from "./errors";
import { inputSchema } from "./inputs";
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
  const demoInputs = Schema.decodeSync(Schema.Array(inputSchema))([
    {
      inputId: "HDMI_1",
      id: "com.webos.app.hdmi1",
      label: "Game console",
      connected: true,
      signal: true,
      params: {},
    },
    { inputId: "HDMI_2", id: "com.webos.app.hdmi2", label: "HDMI 2", connected: false, params: {} },
    {
      inputId: "HDMI_3",
      id: "com.webos.app.hdmi3",
      label: "Receiver",
      connected: true,
      params: {},
    },
  ]);
  const inputs = Stream.make(demoInputs);
  const openInputPicker = Effect.void;
  return {
    check,
    launch,
    homeInfo,
    inputs,
    openInputPicker,
    apps: Stream.empty,
    readIcons: () => Effect.succeed(new Map()),
    allSettingsDestination: Effect.succeed("remoteInstructions"),
    openAllSettings: Effect.fail(new TvHostError({ reason: "UnsupportedHost" })),
  } satisfies TvHostShape;
}

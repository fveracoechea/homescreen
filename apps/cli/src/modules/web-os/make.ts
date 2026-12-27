import { Effect, Schema } from "effect";
import { Ssh, type SshReadFailed, type SshReply } from "../ssh/main";
import { InspectionFailed } from "./errors";
import type { WebOsInspection, WebOsShape } from "./main";
import { observePerformance } from "./performance";
import {
  HomebrewConfiguration,
  HomebrewManifest,
  HomeChooserReply,
  SystemReply,
  UserId,
  type LunaFailure,
} from "./schemas";

type ReadFailure = SshReadFailed | Schema.SchemaError;
type System = WebOsInspection["system"];
type HomebrewChannel = WebOsInspection["homebrewChannel"];
type HomeChooser = WebOsInspection["homeChooser"];

const unexpectedExit = { status: "unknown", reason: "read-failed" } as const;

function unknown(error: ReadFailure) {
  if (error._tag === "SchemaError" || error.reason === "output-limit") {
    return { status: "unknown", reason: "invalid-response" } as const;
  }
  return {
    status: "unknown",
    reason: error.reason === "timeout" ? "timeout" : "read-failed",
  } as const;
}

function unavailable(failure: LunaFailure) {
  const { errorCode, errorText = "" } = failure;
  if (errorCode === "forbidden" || /denied/i.test(errorText)) {
    return { status: "unavailable", reason: "denied" } as const;
  }
  if (
    /service does not exist|unknown service|method .* does not exist|unknown method/i.test(
      errorText,
    )
  ) {
    return { status: "unavailable", reason: "missing" } as const;
  }
  return unexpectedExit;
}

const systemInformation = Effect.fn("WebOs.systemInformation")(function* (reply: SshReply) {
  const decoded = yield* Schema.decodeEffect(SystemReply)(reply.stdout);
  if (!decoded.returnValue) return unavailable(decoded);
  if (reply.exitCode !== 0) return unexpectedExit;
  return {
    status: "available",
    model: decoded.modelName,
    firmware: decoded.firmwareVersion,
    platform: decoded.sdkVersion,
  } satisfies System;
});

const homebrewInstallation = Effect.fn("WebOs.homebrewInstallation")(function* (reply: SshReply) {
  if (reply.exitCode === 44) return { status: "unavailable", reason: "missing" } as const;
  if (reply.exitCode !== 0 && reply.exitCode !== 45) return unexpectedExit;
  const { version } = yield* Schema.decodeEffect(HomebrewManifest)(reply.stdout);
  if (reply.exitCode === 45)
    return { status: "unavailable", reason: "not-ready", version } as const;
  return { status: "available", version } as const;
});

function homebrewReadiness(observed: HomebrewChannel, system: System): HomebrewChannel {
  if (!observed.version || system.status !== "available") return observed;
  const [platformMajor = 0] = system.platform.split(".").map(Number);
  const [major = 0, minor = 0] = observed.version.split(".").map(Number);
  if (platformMajor >= 11 && major === 0 && minor < 8) {
    return { status: "unsupported", reason: "version", version: observed.version };
  }
  return observed;
}

const homebrewConfiguration = Effect.fn("WebOs.homebrewConfiguration")(function* (reply: SshReply) {
  const decoded = yield* Schema.decodeEffect(HomebrewConfiguration)(reply.stdout);
  if (!decoded.returnValue) return unavailable(decoded);
  if (reply.exitCode !== 0) return unexpectedExit;
  if (!decoded.root) return { status: "unavailable", reason: "not-ready" } as const;
  return { status: "available" } as const;
});

const homeChooserInformation = Effect.fn("WebOs.homeChooserInformation")(function* (
  reply: SshReply,
) {
  const decoded = yield* Schema.decodeEffect(HomeChooserReply)(reply.stdout);
  if (!decoded.returnValue) return unavailable(decoded);
  if (reply.exitCode !== 0) return unexpectedExit;
  const observed = { version: decoded.version, apiLevel: decoded.apiVersion, root: decoded.root };
  if (observed.apiLevel < 2) {
    return { status: "unsupported", reason: "api-level", ...observed } satisfies HomeChooser;
  }
  if (!observed.root) {
    return { status: "unavailable", reason: "not-ready", ...observed } satisfies HomeChooser;
  }
  return { status: "available", ...observed } satisfies HomeChooser;
});

export const make = Effect.gen(function* () {
  const ssh = yield* Ssh;
  const readHomebrew = Effect.fn("WebOs.readHomebrew")(function* () {
    const installation = yield* ssh
      .read("homebrew")
      .pipe(Effect.flatMap(homebrewInstallation), Effect.catch(unknownEffect));
    if (installation.status !== "available") return installation;
    return yield* ssh.read("homebrewRoot").pipe(
      Effect.flatMap(homebrewConfiguration),
      Effect.catch(unknownEffect),
      Effect.map((status) => ({ ...status, version: installation.version })),
    );
  });
  const requireRoot = Effect.gen(function* () {
    const identity = yield* ssh.read("identity").pipe(
      Effect.mapError(
        ({ reason }) =>
          new InspectionFailed({
            reason: reason === "output-limit" ? "invalid-response" : reason,
          }),
      ),
    );
    if (identity.exitCode !== 0) return yield* new InspectionFailed({ reason: "ssh-failed" });
    const uid = yield* Schema.decodeEffect(UserId)(identity.stdout).pipe(
      Effect.mapError(() => new InspectionFailed({ reason: "invalid-response" })),
    );
    if (uid !== "0") return yield* new InspectionFailed({ reason: "insufficient-access" });
  });

  const inspect = Effect.gen(function* () {
    yield* requireRoot;
    const [system, homebrew, homeChooser] = yield* Effect.all(
      [
        ssh.read("system").pipe(Effect.flatMap(systemInformation), Effect.catch(unknownEffect)),
        readHomebrew(),
        ssh
          .read("homeChooser")
          .pipe(Effect.flatMap(homeChooserInformation), Effect.catch(unknownEffect)),
      ],
      { concurrency: 2 },
    );
    return { system, homebrewChannel: homebrewReadiness(homebrew, system), homeChooser };
  });

  return {
    inspect,
    performance: requireRoot.pipe(Effect.andThen(observePerformance(ssh))),
  } satisfies WebOsShape;
});

function unknownEffect(error: ReadFailure) {
  return Effect.succeed(unknown(error));
}

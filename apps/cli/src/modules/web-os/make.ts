import { createHash } from "node:crypto";
import { Effect, Equal, Redacted, Schema } from "effect";
import { Ssh, type SshReadFailed, type SshReply, type SystemSettingKey } from "../ssh/main";
import { InspectionFailed, SettingWriteFailed } from "./errors";
import type {
  SettingChange,
  SettingName,
  SettingObservation,
  WebOsDevice,
  WebOsInspection,
  WebOsShape,
} from "./main";
import { observePerformance } from "./performance";
import { observePreloadSetting } from "./preload";
import { nativePrivacySetting } from "./privacy";
import { makePromotionalApps } from "./promotional-apps";
import {
  BootId,
  HomebrewConfiguration,
  HomebrewManifest,
  HomeChooserReply,
  OnOff,
  PreloadSettingName,
  PrivacySettingName,
  SystemReply,
  SystemSettingReply,
  UserId,
  type LunaFailure,
} from "./schemas";
import { makeUpdateProtection } from "./update-protection";

type ReadFailure = SshReadFailed | Schema.SchemaError;
type System = WebOsInspection["system"];
type HomebrewChannel = WebOsInspection["homebrewChannel"];
type HomeChooser = WebOsInspection["homeChooser"];

const unexpectedExit = { status: "unknown", reason: "read-failed" } as const;
const WriteAcknowledgement = Schema.fromJsonString(
  Schema.Struct({
    returnValue: Schema.Literal(true),
    method: Schema.optionalKey(Schema.Literal("setSystemSettings")),
  }),
);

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

const decodeSystemSetting = Effect.fn("WebOs.decodeSystemSetting")(function* (
  reply: SshReply,
  key: SystemSettingKey,
): Effect.fn.Return<typeof SettingObservation.Type, Schema.SchemaError> {
  const decoded = yield* Schema.decodeEffect(SystemSettingReply)(reply.stdout);
  if (!decoded.returnValue) {
    const access = unavailable(decoded);
    if (access.reason === "missing") return { status: "unsupported", reason: "not-supported" };
    if (access.reason === "denied") return { status: "unknown", reason: "denied" };
    return unexpectedExit;
  }
  if (reply.exitCode !== 0) return unexpectedExit;
  if (decoded.category !== undefined && decoded.category !== Ssh.systemSettings[key].category)
    return { status: "unknown", reason: "invalid-response" };
  if (!Object.hasOwn(decoded.settings, key))
    return { status: "unsupported", reason: "not-supported" };
  const value = yield* Schema.decodeUnknownEffect(OnOff)(decoded.settings[key]);
  return { status: "available", value: value === "on" };
});

function inspectionFailure(failure: SshReadFailed): InspectionFailed {
  const { reason } = failure;
  return new InspectionFailed({ reason: reason === "output-limit" ? "invalid-response" : reason });
}

const verifyRoot = Effect.fn("WebOs.verifyRoot")(function* (reply: SshReply) {
  if (reply.exitCode !== 0) return yield* new InspectionFailed({ reason: "ssh-failed" });
  const uid = yield* Schema.decodeEffect(UserId)(reply.stdout).pipe(
    Effect.mapError(() => new InspectionFailed({ reason: "invalid-response" })),
  );
  if (uid !== "0") return yield* new InspectionFailed({ reason: "insufficient-access" });
});

export const make = Effect.gen(function* () {
  const ssh = yield* Ssh;
  const updates = makeUpdateProtection(ssh);
  const identify = Effect.gen(function* () {
    const reply = yield* ssh.read("profileIdentity").pipe(Effect.mapError(inspectionFailure));
    yield* verifyRoot(reply);
    if (!reply.hostKey) return yield* new InspectionFailed({ reason: "device-identity" });
    return reply.hostKey;
  });
  const observeBoot = (device: WebOsDevice) =>
    ssh.read("bootId").pipe(
      Effect.map(({ exitCode, hostKey, stdout }) => {
        if (exitCode !== 0 || !Equal.equals(device, hostKey)) return null;
        const id = Schema.decodeOption(BootId)(stdout.trim()).valueOrUndefined;
        return id === undefined ? null : Redacted.make(id);
      }),
      Effect.catchTag("Ssh.SshReadFailed", () => Effect.succeed(null)),
    );
  const observeSystemSetting = Effect.fn("WebOs.observeSystemSetting")(function* (
    key: SystemSettingKey,
  ) {
    const reply = yield* ssh.read(key).pipe(Effect.mapError(inspectionFailure));
    if (reply.exitCode === 46)
      return yield* new InspectionFailed({ reason: "insufficient-access" });
    if (!reply.hostKey) return yield* new InspectionFailed({ reason: "device-identity" });
    const observation = yield* decodeSystemSetting(reply, key).pipe(
      Effect.catchTag("SchemaError", () =>
        Effect.succeed({ status: "unknown", reason: "invalid-response" } as const),
      ),
    );
    return { device: reply.hostKey, observation };
  });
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
  const inspect = Effect.gen(function* () {
    yield* ssh
      .read("identity")
      .pipe(Effect.mapError(inspectionFailure), Effect.flatMap(verifyRoot));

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

  const performance = Effect.gen(function* () {
    const key = yield* identify.pipe(
      Effect.catchTag("WebOs.InspectionFailed", (error) =>
        error.reason === "device-identity" ? Effect.succeed(null) : Effect.fail(error),
      ),
    );
    const deviceIdentity = key
      ? createHash("sha256")
          .update(`homescreen/performance/ssh-host-key:${Redacted.value(key)}`)
          .digest("hex")
      : null;
    const observation = yield* observePerformance(ssh, key);
    return { deviceIdentity, ...observation };
  });
  const observeSetting = Effect.fn("WebOs.observeSetting")(function* (
    setting: typeof SettingName.Type,
  ) {
    if (Schema.is(PrivacySettingName)(setting)) {
      const native = nativePrivacySetting(setting);
      if (native) return yield* observeSystemSetting(native.key);
    }
    const device = yield* identify;
    if (Schema.is(PreloadSettingName)(setting)) {
      return { device, observation: yield* observePreloadSetting(ssh, device, setting) };
    }
    if (setting === "autoUpdate")
      return { device, observation: yield* updates.support(device, "automaticUpdate") };
    if (setting === "homebrewBlockUpdates") {
      const config = yield* updates.observeHomebrewConfig(device);
      return {
        device,
        observation: {
          status: "unsupported",
          reason: "irreversible-side-effects",
          ...(config ? { current: config.blockUpdates } : {}),
        } as const,
      };
    }
    return {
      device,
      observation: { status: "unsupported", reason: "voice-not-separable" } as const,
    };
  });
  const setSetting = (setting: typeof SettingName.Type, change: SettingChange) => {
    const key =
      setting === "autoUpdate"
        ? Ssh.systemSettings.automaticUpdate.key
        : Schema.is(PrivacySettingName)(setting)
          ? nativePrivacySetting(setting)?.key
          : undefined;
    if (!key) return undefined;
    const { device, before, value } = change;
    const write = ssh.writeSystemSetting?.({ setting: key, value, device });
    if (!write) return undefined;
    return Effect.gen(function* () {
      const current = yield* observeSetting(setting);
      if (
        !Equal.equals(device, current.device) ||
        current.observation.status !== "available" ||
        current.observation.value !== before
      )
        return yield* new SettingWriteFailed({ reason: "write-unconfirmed" });
      const reply = yield* write;
      if (
        reply.exitCode !== 0 ||
        !Equal.equals(device, reply.hostKey) ||
        !Schema.decodeOption(WriteAcknowledgement)(reply.stdout).valueOrUndefined
      )
        return yield* new SettingWriteFailed({ reason: "write-unconfirmed" });
    }).pipe(Effect.mapError(() => new SettingWriteFailed({ reason: "write-unconfirmed" })));
  };
  return {
    inspect,
    identify,
    observeBoot,
    observeSetting,
    performance,
    ...(ssh.writeSystemSetting ? { setSetting } : {}),
    ...makePromotionalApps(ssh),
    observeUpdateProtection: updates.observeUpdateProtection,
  } satisfies WebOsShape;
});

function unknownEffect(error: ReadFailure) {
  return Effect.succeed(unknown(error));
}

import { Effect, Equal, Schema } from "effect";
import type { SshShape, UpdateProbe } from "../ssh/main";
import { InspectionFailed } from "./errors";
import type { WebOsDevice } from "./main";
import type { SettingObservation } from "./schemas";

const SupportReply = Schema.fromJsonString(
  Schema.Union([
    Schema.Struct({
      returnValue: Schema.Literal(true),
      category: Schema.optionalKey(Schema.Literal("support")),
      settings: Schema.Struct({
        automaticUpdate: Schema.optionalKey(Schema.Unknown),
        softwareUpdateEnable: Schema.optionalKey(Schema.Unknown),
      }),
    }),
    Schema.Struct({
      returnValue: Schema.Literal(false),
      errorText: Schema.optionalKey(Schema.String),
    }),
  ]),
);
const HomebrewUpdateReply = Schema.fromJsonString(
  Schema.Struct({
    returnValue: Schema.Literal(true),
    root: Schema.Literal(true),
    blockUpdates: Schema.Boolean,
    failsafe: Schema.Boolean,
  }),
);

const updateHosts = ["snu.lge.com", "su-dev.lge.com", "su.lge.com", "su-ssl.lge.com"] as const;
type LocalHosts = "notObserved" | "blocked" | "partial" | "unknown";

export interface UpdateProtectionObservation {
  readonly softwareUpdateEnable: boolean | null;
  readonly homebrewFlag: boolean | null;
  readonly localHosts: LocalHosts;
  readonly changedThisBoot: boolean | null;
}

function localHosts(source: string | null): LocalHosts {
  if (source === null) return "unknown";
  const rows = source.trim().split(/\s*\n\s*/);
  if (!rows[0]) return "notObserved";
  const mappings = new Set(rows);
  const allMapped = updateHosts.every(
    (host) => mappings.has(`${host} 127.0.0.1`) && mappings.has(`${host} ::1`),
  );
  return allMapped && mappings.size === updateHosts.length * 2 ? "blocked" : "partial";
}

function changedThisBoot(source: string | null): boolean | null {
  const match = source && /^(\d{1,12})\s+(\d{1,12})$/.exec(source.trim());
  if (!match) return null;
  const [, boot, modified] = match;
  return Number(modified) > Number(boot);
}

type SupportRead = "automaticUpdate" | "softwareUpdateEnable";

function lunaFailure(errorText = ""): typeof SettingObservation.Type {
  if (/no matched result|unknown method|unknown service/i.test(errorText))
    return { status: "unsupported", reason: "not-supported" };
  if (/denied|forbidden/i.test(errorText)) return { status: "unknown", reason: "denied" };
  return { status: "unknown", reason: "read-failed" };
}

export function makeUpdateProtection(ssh: SshShape) {
  const read = Effect.fn("WebOs.readUpdateProtection")(function* (
    device: WebOsDevice,
    probe: UpdateProbe | SupportRead,
  ) {
    const result = yield* ssh.read(probe).pipe(
      Effect.mapError(
        ({ reason }) =>
          new InspectionFailed({
            reason: reason === "output-limit" ? "invalid-response" : reason,
          }),
      ),
    );
    if (!Equal.equals(device, result.hostKey))
      return yield* new InspectionFailed({ reason: "device-identity" });
    if (result.exitCode === 46)
      return yield* new InspectionFailed({ reason: "insufficient-access" });
    return result;
  });

  const support = Effect.fn("WebOs.readUpdateSetting")(function* (
    device: WebOsDevice,
    key: SupportRead,
  ): Effect.fn.Return<typeof SettingObservation.Type, InspectionFailed> {
    const { stdout, exitCode } = yield* read(device, key);
    const parsed = Schema.decodeOption(SupportReply)(stdout);
    const reply = parsed.valueOrUndefined;
    if (!reply) return { status: "unknown", reason: "invalid-response" };
    if (!reply.returnValue) return lunaFailure(reply.errorText);
    if (exitCode !== 0) return { status: "unknown", reason: "read-failed" };
    const value = reply.settings[key];
    if (value === undefined) return { status: "unsupported", reason: "not-supported" };
    if (key === "automaticUpdate" && (value === "on" || value === "off"))
      return { status: "available", value: value === "on" };
    if (
      key === "softwareUpdateEnable" &&
      (typeof value === "boolean" || value === "true" || value === "false")
    )
      return { status: "available", value: value === true || value === "true" };
    return { status: "unknown", reason: "invalid-response" };
  });

  const successfulRead = (device: WebOsDevice, probe: UpdateProbe): Effect.Effect<string | null> =>
    read(device, probe).pipe(
      Effect.map(({ exitCode, stdout }) => (exitCode === 0 ? stdout : null)),
      Effect.catchTag("WebOs.InspectionFailed", () => Effect.succeed(null)),
    );

  const observeHomebrewConfig = (device: WebOsDevice) =>
    successfulRead(device, "homebrewUpdateConfig").pipe(
      Effect.map((source) =>
        source === null
          ? undefined
          : Schema.decodeOption(HomebrewUpdateReply)(source).valueOrUndefined,
      ),
    );

  const observeUpdateProtection = Effect.fn("WebOs.observeUpdateProtection")(function* (
    device: WebOsDevice,
  ): Effect.fn.Return<UpdateProtectionObservation> {
    const readings = yield* Effect.all(
      {
        software: Effect.option(support(device, "softwareUpdateEnable")),
        config: observeHomebrewConfig(device),
        hosts: successfulRead(device, "localUpdateHosts"),
      },
      { concurrency: 2 },
    );
    const { config, hosts } = readings;
    const software = readings.software.valueOrUndefined;
    const boot =
      config?.blockUpdates && !config.failsafe
        ? yield* successfulRead(device, "homebrewUpdateBoot")
        : null;
    return {
      softwareUpdateEnable: software?.status === "available" ? software.value : null,
      homebrewFlag: config?.blockUpdates ?? null,
      localHosts: localHosts(hosts),
      changedThisBoot: changedThisBoot(boot),
    };
  });

  return { support, observeHomebrewConfig, observeUpdateProtection };
}

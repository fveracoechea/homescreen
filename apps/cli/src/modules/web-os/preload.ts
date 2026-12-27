import { Effect, Equal, Schema, type Option } from "effect";
import type { SshShape } from "../ssh/main";
import { InspectionFailed } from "./errors";
import type { SettingObservation, WebOsDevice } from "./main";
import { PreloadSummaryTarget, preloadSettings, type PreloadSummary } from "./preload-settings";
import { AppId, LunaFailure, type PreloadSettingName } from "./schemas";

const managedApps = {
  browser: "com.webos.app.browser",
  assistant: "com.webos.app.googleassistant",
  tips: "com.webos.app.tips",
} as const;

const additionalApps = {
  advertising: "com.webos.app.adapp",
  "brand-shop": "com.webos.app.brandshop",
  "store-demo": "com.webos.app.store-demo",
  "sync-demo": "com.webos.app.sync-demo",
  "amazon-echo": "com.webos.app.amazon-echo",
  "google-home": "com.webos.app.google-home",
  music: "com.webos.app.music",
  "photo-video": "com.webos.app.photovideo",
  "cheering-tv": "com.webos.app.cheeringtv",
  "live-tv": "com.webos.app.livetv",
} as const;

const InstalledReply = Schema.fromJsonString(
  Schema.Union([
    Schema.Struct({
      returnValue: Schema.Literal(true),
      apps: Schema.Array(Schema.Struct({ id: AppId })),
    }),
    LunaFailure,
  ]),
);

const PreloadReply = Schema.fromJsonString(
  Schema.Union([
    Schema.Struct({
      returnValue: Schema.Literal(true),
      applications: Schema.Array(
        Schema.Struct({
          id: AppId,
          isEnabled: Schema.Boolean,
          isAllowed: Schema.optionalKey(Schema.Boolean),
        }),
      ),
    }),
    LunaFailure,
  ]),
);

const Configuration = Schema.fromJsonString(
  Schema.Struct({ allowedApps: Schema.Record(Schema.String, Schema.Unknown) }),
);

type Unobserved = Exclude<typeof SettingObservation.Type, { status: "available" }>;
const unsupported = { status: "unsupported", reason: "not-supported" } as const;
const invalidResponse = { status: "unknown", reason: "invalid-response" } as const;
const failedRead = { status: "unknown", reason: "read-failed" } as const;
const conflict = { status: "conflict", reason: "conflicting-values" } as const;

function rejected(failure: LunaFailure): Unobserved {
  const { errorText = "", errorCode } = failure;
  if (errorCode === "forbidden" || /denied/i.test(errorText))
    return { status: "unknown", reason: "denied" };
  if (
    /service does not exist|unknown service|method .* does not exist|unknown method/i.test(
      errorText,
    )
  )
    return unsupported;
  return failedRead;
}

function available<A>(value: A) {
  return { status: "available", value } as const;
}

type Evidence<A> = ReturnType<typeof available<A>> | Unobserved;
interface Policy {
  readonly appId: string;
  readonly enabled: boolean;
  readonly allowed: boolean | null;
}

export function preloadInspection(ssh: SshShape, device: WebOsDevice | null) {
  const read = Effect.fn("WebOs.readPreloadEvidence")(function* (
    probe: "installedApps" | "preloadPolicies" | "preloadConfiguration",
  ) {
    const reply = yield* ssh
      .read(probe)
      .pipe(Effect.catchTag("Ssh.SshReadFailed", () => Effect.succeed(null)));
    if (device && reply && !Equal.equals(reply.hostKey, device))
      return yield* new InspectionFailed({ reason: "device-identity" });
    if (reply?.exitCode === 46)
      return yield* new InspectionFailed({ reason: "insufficient-access" });
    return reply;
  });

  const luna = <A extends { readonly returnValue: true }>(
    probe: "installedApps" | "preloadPolicies",
    decode: (source: string) => Option.Option<A | LunaFailure>,
  ) =>
    read(probe).pipe(
      Effect.map((reply): Evidence<A> => {
        if (!reply) return failedRead;
        const decoded = decode(reply.stdout);
        if (decoded._tag === "None") return invalidResponse;
        if (!decoded.value.returnValue) return rejected(decoded.value);
        return reply.exitCode === 0 ? available(decoded.value) : failedRead;
      }),
    );

  const inventory = luna("installedApps", Schema.decodeOption(InstalledReply)).pipe(
    Effect.map((result) =>
      result.status === "available"
        ? available(new Set(result.value.apps.map(({ id }) => id)))
        : result,
    ),
  );
  const policies = luna("preloadPolicies", Schema.decodeOption(PreloadReply)).pipe(
    Effect.map((result) =>
      result.status === "available"
        ? available(
            result.value.applications.map(({ id, isEnabled, isAllowed }): Policy => ({
              appId: id,
              enabled: isEnabled,
              allowed: isAllowed ?? null,
            })),
          )
        : result,
    ),
  );
  const configuration = read("preloadConfiguration").pipe(
    Effect.map((reply) => {
      if (reply?.exitCode === 44) return unsupported;
      if (reply?.exitCode !== 0) return failedRead;
      const parsed = Schema.decodeOption(Configuration)(reply.stdout);
      return parsed._tag === "Some" ? available(parsed.value.allowedApps) : invalidResponse;
    }),
  );
  return { inventory, policies, configuration };
}

function persisted(configuration: Evidence<Readonly<Record<string, unknown>>>, id: string) {
  if (configuration.status !== "available") return configuration;
  if (!Object.hasOwn(configuration.value, id)) return unsupported;
  const enabled = configuration.value[id];
  return typeof enabled === "boolean" ? available(enabled) : invalidResponse;
}

export const observePreloadSetting = Effect.fn("WebOs.observePreloadSetting")(function* (
  ssh: SshShape,
  device: WebOsDevice,
  setting: typeof PreloadSettingName.Type,
): Effect.fn.Return<typeof SettingObservation.Type, InspectionFailed> {
  const control = preloadSettings.find((entry) => entry.setting === setting);
  if (!control) return unsupported;
  const appId = managedApps[control.target];
  const reads = preloadInspection(ssh, device);
  const inventory = yield* reads.inventory;
  if (inventory.status !== "available") return inventory;
  if (!inventory.value.has(appId)) return unsupported;
  const policies = yield* reads.policies;
  if (policies.status !== "available") return policies;
  const [policy, ...duplicates] = policies.value.filter((entry) => entry.appId === appId);
  if (!policy) return unsupported;
  if (duplicates.length !== 0) return conflict;
  return control.scope === "runtime"
    ? available(policy.enabled)
    : persisted(yield* reads.configuration, appId);
});

interface PreloadObservations {
  readonly inventory: Evidence<ReadonlySet<string>>;
  readonly policies: Evidence<ReadonlyArray<Policy>>;
  readonly configuration: Evidence<Readonly<Record<string, unknown>>>;
  readonly runningApps: ReadonlyArray<string> | null;
}

function control(
  installed: boolean | null,
  runtime: Evidence<Policy>,
  persistent: Evidence<boolean>,
): PreloadSummary["control"] {
  if (installed === false || runtime.status === "unsupported") return "unsupported";
  if (installed === null || runtime.status !== "available") return "unknown";
  return persistent.status === "available" ? "persistent" : "runtime-only";
}

export function summarizePreloads(observations: PreloadObservations) {
  const { inventory, policies, configuration, runningApps } = observations;
  const running = runningApps && new Set(runningApps);
  const runtimeByApp = new Map<string, Evidence<Policy>>();
  if (policies.status === "available") {
    for (const policy of policies.value)
      runtimeByApp.set(policy.appId, runtimeByApp.has(policy.appId) ? conflict : available(policy));
  }
  const targets = { ...managedApps, ...additionalApps } satisfies Record<
    PreloadSummary["target"],
    string
  >;
  const summaries: PreloadSummary[] = [];
  for (const target of PreloadSummaryTarget.literals) {
    const appId = targets[target];
    const runtime =
      policies.status === "available" ? (runtimeByApp.get(appId) ?? unsupported) : policies;
    const persistent = persisted(configuration, appId);
    const installed = inventory.status === "available" ? inventory.value.has(appId) : null;
    summaries.push({
      target,
      control: Object.hasOwn(managedApps, target)
        ? control(installed, runtime, persistent)
        : "unsupported",
      runtimeEnabled: runtime.status === "available" ? runtime.value.enabled : null,
      persistentAllowed: persistent.status === "available" ? persistent.value : null,
      appManagerRunning: running?.has(appId) ?? null,
    });
  }
  return summaries;
}

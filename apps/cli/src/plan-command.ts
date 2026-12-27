import { readFile } from "node:fs/promises";
import { Config, Console, Effect, Layer, Option, Redacted, Schema } from "effect";
import { CliError, Command, Flag } from "effect/cli";
import { inspection } from "./inspection";
import {
  ProfileInputFailed,
  TvProfile,
  decodeTvProfile,
  DnsEvidence,
  profileEditorSchema,
  type PlanReport,
  type ExecutionFailed,
  type ExecutionCause,
  type RebootReport,
  type RestoreReport,
  type UpdateStatus,
} from "./modules/tv-profile/main";
import {
  PromotionalMembership,
  WebOs,
  type PromotionalSetting,
  type WebOsDevice,
} from "./modules/web-os/main";

const inputDiagnostics = {
  "unreadable-profile": "Could not read the TV Profile.",
  "invalid-profile":
    "Invalid TV Profile. Check the version and settings against homescreen profile-schema.",
} satisfies Record<ProfileInputFailed["reason"], string>;

const reasons = {
  "already-matches": "Current value matches the profile.",
  "value-differs": "Current value differs from the profile.",
  "not-supported": "This setting is unsupported.",
  "voice-not-separable":
    "No separate hands-free switch was verified; combined voice settings are unchanged. Dictation may use network speech services.",
  "missing-block-list": "No existing regional block list of this type was found.",
  "app-not-installed": "App is not installed.",
  "invalid-block-lists": "The regional block-list layout is malformed.",
  "ambiguous-block-lists": "The regional block lists do not identify one region.",
  "regional-list-changed": "The selected region differs from the Recovery Journal.",
  "irreversible-side-effects":
    "Homebrew blocking changes another update setting and can delete downloaded update metadata on boot.",
  drifted: "Current value differs from the last verified apply.",
  "conflicting-values": "webOS returned conflicting values for this setting.",
  denied: "The webOS settings service denied the read.",
  "invalid-response": "webOS did not return a recognized setting value.",
  "read-failed": "The setting read did not complete.",
};

const settingLabels = {
  "privacy.promotions": "Home Promotion",
  "privacy.adCookie": "Advertising cookies",
  "privacy.livePlus": "Live Plus",
  "privacy.welcomeFeature": "Welcome Feature",
  "privacy.sportsAlarm": "Sports Alert",
  "privacy.livePromotion": "Live TV Promotion",
  "privacy.webOSPromotionVideo": "webOS Promotion Video",
  "privacy.promotionStreamer": "Promotion Streamer",
  "privacy.contentRecommendation": "Content Recommendations",
  "privacy.handsFreeVoice": "Hands-free Voice",
  "updates.autoUpdate": "LG Auto Update",
  "updates.homebrew": "Homebrew blocking",
  "preloading.browser.persistent": "Browser preload (persistent)",
  "preloading.browser.runtime": "Browser preload (runtime)",
  "preloading.assistant.persistent": "Google Assistant preload (persistent)",
  "preloading.assistant.runtime": "Google Assistant preload (runtime)",
  "preloading.tips.persistent": "Tips preload (persistent)",
  "preloading.tips.runtime": "Tips preload (runtime)",
} satisfies Record<
  Exclude<PlanReport["operations"][number]["setting"], PromotionalSetting>,
  string
>;

const promotionalLabels = {
  advertisingApp: "Advertising App",
  brandShop: "Brand Shop",
  storeDemo: "Store Demo",
  syncDemo: "Sync Demo",
};

function settingLabel(setting: PlanReport["operations"][number]["setting"]) {
  const labels: Readonly<Partial<Record<typeof setting, string>>> = settingLabels;
  const label = labels[setting];
  if (label) return label;
  const membership = Schema.decodeUnknownOption(PromotionalMembership)(setting);
  if (Option.isNone(membership)) return setting;
  const [, kind, , app, , region] = membership.value;
  const list = region === "-" ? `${kind} list` : `${region} ${kind} list`;
  return `${promotionalLabels[app]} (${list})`;
}

function describeValue(
  value: boolean | null,
  setting: PlanReport["operations"][number]["setting"],
) {
  if (value === null) return "unknown";
  if (setting.startsWith("applications.")) return value ? "hidden" : "visible";
  return value ? "on" : "off";
}

function format(report: PlanReport): string {
  if (report.operations.length === 0) return "No settings are managed by this TV Profile.";
  return report.operations
    .map(({ setting, current, desired, status, operation, reason, blocked, nativeSetting }) => {
      const summary = `${settingLabel(setting)}: ${describeValue(current, setting)} → ${describeValue(desired, setting)}`;
      const decision = `[${status.replace("-", " ")}; ${operation}]`;
      const native = nativeSetting ? ` (${nativeSetting.category}/${nativeSetting.key})` : "";
      return `${summary} ${decision}${native} ${reasons[reason]}${blocked ? " Blocks application." : ""}`;
    })
    .join("\n");
}

const readProfile = Effect.fn("readProfile")(function* (path: string) {
  const source = yield* Effect.tryPromise({
    try: (signal) => readFile(path, { encoding: "utf8", signal }),
    catch: () => new ProfileInputFailed({ reason: "unreadable-profile" }),
  });
  return yield* decodeTvProfile(source).pipe(
    Effect.mapError(() => new ProfileInputFailed({ reason: "invalid-profile" })),
  );
});

const changeDiagnostics = {
  storage: "Could not safely access or persist the Recovery Journal.",
  locked: "Another command is writing the Recovery Journal.",
  "invalid-journal": "The Recovery Journal or its backup is invalid. Preserve it for recovery.",
  "wrong-device": "The verified TV does not match the Recovery Journal.",
  "invalid-backup": "The recovery backup is missing, invalid or not private.",
  "backup-conflict": "The recovery backup conflicts with first originals already recorded locally.",
  conflict: "Observed settings or verified TV identities conflict.",
  "stale-precondition": "A reviewed setting changed during execution. Review a fresh Plan.",
  "review-required": "Run homescreen plan and review the current proposal before applying.",
  "required-setting": "The TV cannot meet a required setting.",
  "unsafe-observation":
    "A recorded setting could not be read safely. Pending recovery remains unresolved.",
  unverified: "The setting did not verify. Check the TV state before retrying or restoring.",
  "writes-disabled": "TV writes are disabled pending an owner-approved rehearsal.",
  "write-unconfirmed":
    "The write was not confirmed. Check the TV state before retrying or restoring.",
  "reboot-unverified":
    "Could not confirm that all baseline readings came from one verified TV boot.",
  "no-verified-settings": "No current values match settings verified by an earlier apply.",
} satisfies Record<Exclude<ExecutionCause, { _tag: "WebOs.InspectionFailed" }>["reason"], string>;

function reportFailure(json: boolean) {
  return (
    error: ExecutionCause | ExecutionFailed | ProfileInputFailed,
  ): Effect.Effect<never, CliError.UserError> => {
    if (error._tag === "TvProfile.ExecutionFailed") {
      const { failure, progress } = error;
      return Effect.gen(function* () {
        const output = json
          ? JSON.stringify({ error: failure.reason, progress })
          : progress.map(({ setting, status }) => `${settingLabel(setting)}: ${status}`).join("\n");
        yield* Console.log(output);
        return yield* reportFailure(false)(failure);
      });
    }
    if (error._tag === "WebOs.InspectionFailed")
      return inspection.reportFailure({ json, reason: error.reason });
    const cause =
      error._tag === "TvProfile.ProfileInputFailed"
        ? inputDiagnostics[error.reason]
        : changeDiagnostics[error.reason];
    return Effect.gen(function* () {
      if (json) yield* Console.log(JSON.stringify({ error: error.reason }));
      return yield* new CliError.UserError({ cause });
    });
  };
}

function formatRestore(report: RestoreReport) {
  const settings = report.operations.length
    ? report.operations
        .map(
          ({ setting, current, original, status }) =>
            `${settingLabel(setting)}: ${describeValue(current, setting)} → ${describeValue(original, setting)} [${status.replace("-", " ")}]`,
        )
        .join("\n")
    : "The Recovery Journal has no managed changes.";
  return `${settings}\nNo managed startup enforcement to remove.\nRestore Default Home separately in Home Chooser.`;
}

const homebrewLabels = {
  unknown: "unknown",
  disabled: "disabled",
  pendingReboot: "configured; pending reboot",
  configuredUnverified: "configured; blocking unverified",
  observedBlocked: "configured; local blocking observed",
} satisfies Record<UpdateStatus["homebrew"], string>;

function formatUpdateStatus(report: UpdateStatus) {
  return [
    `LG Auto Update: ${report.autoUpdate}`,
    `Homebrew blocking: ${homebrewLabels[report.homebrew]}`,
    `TV-local update host mappings: ${report.localHosts === "notObserved" ? "not observed" : report.localHosts}`,
    `LG softwareUpdateEnable: ${report.softwareUpdateEnable}`,
    `TV resolver DNS evidence: ${report.dns}`,
    `Homelab resolver DNS evidence: ${report.externalDns}`,
    ...report.updateLimitations,
  ].join("\n");
}

const rebootLabels = {
  "no-baseline": "No reboot baseline has been recorded.",
  "baseline-recorded": "Reboot baseline recorded in the private Recovery Journal.",
  "boot-unverified": "Could not verify a stable boot for this comparison.",
  "same-boot": "Still on the recorded boot; reboot persistence is unverified.",
  "different-boot": "Compared with verified values from a previous boot.",
} satisfies Record<RebootReport["status"], string>;

function formatReboot(report: RebootReport) {
  return [
    rebootLabels[report.status],
    ...report.observations.map(
      ({ setting, before, current, status }) =>
        `${settingLabel(setting)} after reboot: ${describeValue(before, setting)} → ${describeValue(current, setting)} [${status}]`,
    ),
  ].join("\n");
}

const enforcementLabels = {
  "manual-requested": "Startup enforcement: manual. Reapply through a fresh Plan.",
  "no-observed-reset":
    "Startup enforcement: manual. Deferred enforcement was requested, but no reset was observed.",
  "startup-unverified":
    "Startup enforcement: manual. Drift was observed after reboot, but safe deferred execution and startup timing have not been verified.",
} satisfies Record<PlanReport["enforcement"]["reason"], string>;

interface ProfileCommandInput<R> {
  readonly host: Flag.Flag<string>;
  readonly json: Flag.Flag<boolean>;
  readonly stateDir: Flag.Flag<Option.Option<string>>;
  readonly profileLayer: (
    host: string,
    stateDir: Option.Option<string>,
    authorizedDevice?: WebOsDevice,
  ) => Layer.Layer<TvProfile, never, R>;
}

export function createProfileCommands<R>(input: ProfileCommandInput<R>) {
  const { host, json, stateDir, profileLayer } = input;
  const common = { host: host.pipe(Flag.withDefault("lg-c3")), json, stateDir };
  const profile = Flag.String("profile").pipe(
    Flag.withDescription("TV Profile JSON file (or set HOMESCREEN_TV_PROFILE)"),
    Flag.withFallbackConfig(Config.String("HOMESCREEN_TV_PROFILE")),
  );
  const authorizeNativeWrites = Flag.String("authorize-native-writes").pipe(
    Flag.withDescription("Authorize this run's native writes to the approved SSH SHA256 host key"),
    Flag.filter(Schema.is(WebOs.HostFingerprint), () => "Use an OpenSSH SHA256 host fingerprint."),
    Flag.map(Redacted.make),
    Flag.optional,
  );
  const tvDnsEvidence = Flag.Literals("tv-dns-evidence", DnsEvidence.literals).pipe(
    Flag.withDescription(
      "Passive DNS evidence for queries from this TV, e.g. from its resolver log",
    ),
    Flag.withDefault("unverified" as const),
  );
  const externalDnsEvidence = Flag.Literals("external-dns-evidence", DnsEvidence.literals).pipe(
    Flag.withDescription(
      "Passive DNS evidence for a lookup from the homelab, independent of the TV",
    ),
    Flag.withDefault("unverified" as const),
  );
  const reportPlan =
    (json: boolean) =>
    (report: PlanReport, suffix = "") =>
      Effect.gen(function* () {
        yield* Console.log(
          json
            ? JSON.stringify(report)
            : `${format(report)}\n${formatReboot(report.reboot)}\n${enforcementLabels[report.enforcement.reason]}\nNo managed startup enforcement to remove.${suffix}`,
        );
        if (report.blocked) {
          const reason = report.operations.some(({ status }) => status === "conflict")
            ? "conflict"
            : "required-setting";
          return yield* new CliError.UserError({ cause: changeDiagnostics[reason] });
        }
      });
  const change =
    (name: "plan" | "apply") =>
    ({ json, profile }: { readonly json: boolean; readonly profile: string }) => {
      const operation = Effect.gen(function* () {
        const profiles = yield* TvProfile;
        const desired = yield* readProfile(profile);
        if (name === "apply") return yield* profiles.apply(desired);
        const proposed = yield* profiles.plan(desired);
        yield* profiles.review(proposed);
        return proposed.report;
      });
      return operation.pipe(
        Effect.catch(reportFailure(json)),
        Effect.flatMap((report) =>
          reportPlan(json)(report, name === "apply" ? "\nTV Profile applied." : ""),
        ),
      );
    };
  const plan = Command.make("plan", { ...common, profile }, change("plan")).pipe(
    Command.withDescription("Preview a TV Profile without changing the TV"),
    Command.provide(({ host, stateDir }) => profileLayer(host, stateDir)),
  );
  const apply = Command.make(
    "apply",
    { ...common, profile, authorizeNativeWrites },
    change("apply"),
  ).pipe(
    Command.withDescription("Apply a reviewed TV Profile"),
    Command.provide(({ host, stateDir, authorizeNativeWrites }) =>
      profileLayer(host, stateDir, Option.getOrUndefined(authorizeNativeWrites)),
    ),
  );
  const restore = Command.make(
    "restore",
    {
      ...common,
      authorizeNativeWrites,
      dryRun: Flag.Boolean("dry-run").pipe(Flag.withDefault(false)),
      from: Flag.String("from").pipe(Flag.optional),
    },
    ({ json, dryRun, from }) =>
      Effect.gen(function* () {
        const profiles = yield* TvProfile;
        const report = yield* profiles.restore({ dryRun, from: Option.getOrUndefined(from) });
        const [only] = report.operations;
        const values =
          report.operations.length < 2
            ? { current: only?.current ?? null, original: only?.original ?? null }
            : {};
        yield* Console.log(
          json
            ? JSON.stringify({ ...report, ...values, dryRun, defaultHome: "separate" })
            : formatRestore(report),
        );
      }).pipe(Effect.catch(reportFailure(json))),
  ).pipe(
    Command.withDescription("Restore settings recorded in the Recovery Journal"),
    Command.provide(({ host, stateDir, dryRun, authorizeNativeWrites }) =>
      profileLayer(
        host,
        stateDir,
        dryRun ? undefined : Option.getOrUndefined(authorizeNativeWrites),
      ),
    ),
  );
  const status = Command.make(
    "status",
    {
      ...common,
      profile: profile.pipe(Flag.optional),
      tvDnsEvidence,
      externalDnsEvidence,
      recordRebootBaseline: Flag.Boolean("record-reboot-baseline").pipe(
        Flag.withDescription("Record current verified settings before a controlled reboot"),
        Flag.withDefault(false),
      ),
    },
    ({ json, profile, tvDnsEvidence, externalDnsEvidence, recordRebootBaseline }) =>
      Effect.gen(function* () {
        const profiles = yield* TvProfile;
        const desired = Option.isSome(profile) ? yield* readProfile(profile.value) : undefined;
        return yield* profiles.status({
          profile: desired,
          recordRebootBaseline,
          dns: tvDnsEvidence,
          externalDns: externalDnsEvidence,
        });
      }).pipe(
        Effect.catch(reportFailure(json)),
        Effect.flatMap((report) => reportPlan(json)(report, `\n${formatUpdateStatus(report)}`)),
      ),
  ).pipe(
    Command.withDescription("Compare live settings with a TV Profile or the last reviewed Plan"),
    Command.provide(({ host, stateDir }) => profileLayer(host, stateDir)),
  );
  const exportRecovery = Command.make(
    "export",
    { ...common, output: Flag.String("output") },
    ({ output, json }) =>
      Effect.gen(function* () {
        const profiles = yield* TvProfile;
        yield* profiles.exportRecovery(output);
        yield* Console.log(
          json ? JSON.stringify({ status: "exported" }) : "Private recovery backup exported.",
        );
      }).pipe(Effect.catch(reportFailure(json))),
  ).pipe(
    Command.withDescription("Export a private, device-bound recovery backup"),
    Command.provide(({ host, stateDir }) => profileLayer(host, stateDir)),
  );
  return [
    plan,
    apply,
    restore,
    status,
    Command.make("recovery").pipe(Command.withSubcommands([exportRecovery])),
  ] as const;
}

export const profileSchemaCommand = Command.make("profile-schema", {}, () =>
  Effect.sync(profileEditorSchema).pipe(
    Effect.flatMap((schema) => Console.log(JSON.stringify(schema, null, 2))),
  ),
).pipe(Command.withDescription("Print the JSON Schema for editing a TV Profile"));

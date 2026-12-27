import { readFile } from "node:fs/promises";
import { Console, Effect, Layer, type Option } from "effect";
import { CliError, Command, Flag } from "effect/cli";
import { inspection } from "./inspection";
import type { JournalFailed } from "./modules/recovery-journal/main";
import {
  ProfileInputFailed,
  TvProfile,
  decodeTvProfile,
  profileEditorSchema,
  type PlanReport,
  type ChangeFailed,
  type RestoreReport,
} from "./modules/tv-profile/main";
import type { HomePromotionWriteFailed, InspectionFailed } from "./modules/web-os/main";

const inputDiagnostics = {
  "unreadable-profile": "Could not read the TV Profile.",
  "invalid-profile":
    "Invalid TV Profile. Check the version and settings against homescreen profile-schema.",
} satisfies Record<ProfileInputFailed["reason"], string>;

const reasons = {
  "already-matches": "Current value matches the profile.",
  "value-differs": "Current value differs from the profile.",
  "not-supported": "The Home Promotion setting is unsupported.",
  denied: "The webOS settings service denied the read.",
  "invalid-response": "webOS did not return a recognized Home Promotion value.",
  "read-failed": "The Home Promotion read did not complete.",
};

function describeValue(value: boolean | null): string {
  if (value === null) return "unknown";
  return value ? "on" : "off";
}

function format(report: PlanReport): string {
  if (report.operations.length === 0) return "No settings are managed by this TV Profile.";
  return report.operations
    .map(({ current, desired, status, operation, reason, blocked }) => {
      const summary = `Home Promotion: ${describeValue(current)} → ${describeValue(desired)}`;
      const decision = `[${status.replace("-", " ")}; ${operation}]`;
      return `${summary} ${decision} ${reasons[reason]}${blocked ? " Required; blocks application." : ""}`;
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
  "review-required": "Run homescreen plan and review the current proposal before applying.",
  "required-setting": "The TV cannot meet a required setting.",
  "unsafe-observation":
    "Home Promotion could not be read safely. Pending recovery remains unresolved.",
  unverified: "Home Promotion did not verify. Check the TV state before retrying or restoring.",
  "writes-disabled": "TV writes are disabled pending an owner-approved rehearsal.",
  "write-unconfirmed":
    "The write was not confirmed. Check the TV state before retrying or restoring.",
} satisfies Record<(ChangeFailed | JournalFailed | HomePromotionWriteFailed)["reason"], string>;

function reportFailure(json: boolean) {
  return (
    error:
      | InspectionFailed
      | ProfileInputFailed
      | ChangeFailed
      | JournalFailed
      | HomePromotionWriteFailed,
  ) => {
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
  const { current, original, status } = report;
  const setting =
    status === "unmanaged"
      ? "The Recovery Journal has no managed Home Promotion change."
      : `Home Promotion: ${describeValue(current)} → ${describeValue(original)} [${status.replace("-", " ")}]`;
  return `${setting}\nRestore Default Home separately in Home Chooser.`;
}

interface ProfileCommandInput<R> {
  readonly host: Flag.Flag<string>;
  readonly json: Flag.Flag<boolean>;
  readonly stateDir: Flag.Flag<Option.Option<string>>;
  readonly profileLayer: (
    host: string,
    stateDir: Option.Option<string>,
  ) => Layer.Layer<TvProfile, never, R>;
}

export function createProfileCommands<R>(input: ProfileCommandInput<R>) {
  const { host, json, stateDir, profileLayer } = input;
  const common = { host: host.pipe(Flag.withDefault("lg-c3")), json, stateDir };
  const profile = Flag.String("profile").pipe(Flag.withDescription("TV Profile JSON file"));
  const change = (name: "plan" | "apply", description: string) =>
    Command.make(name, { ...common, profile }, ({ json, profile }) => {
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
          Effect.gen(function* () {
            const suffix = name === "apply" ? "\nTV Profile applied." : "";
            yield* Console.log(json ? JSON.stringify(report) : `${format(report)}${suffix}`);
            if (report.blocked)
              return yield* new CliError.UserError({
                cause: changeDiagnostics["required-setting"],
              });
          }),
        ),
      );
    }).pipe(
      Command.withDescription(description),
      Command.provide(({ host, stateDir }) => profileLayer(host, stateDir)),
    );
  const restore = Command.make(
    "restore",
    { ...common, dryRun: Flag.Boolean("dry-run").pipe(Flag.withDefault(false)) },
    ({ json, dryRun }) =>
      Effect.gen(function* () {
        const profiles = yield* TvProfile;
        const report = yield* profiles.restore(dryRun);
        yield* Console.log(
          json
            ? JSON.stringify({ ...report, dryRun, defaultHome: "separate" })
            : formatRestore(report),
        );
      }).pipe(Effect.catch(reportFailure(json))),
  ).pipe(
    Command.withDescription("Restore settings recorded in the Recovery Journal"),
    Command.provide(({ host, stateDir }) => profileLayer(host, stateDir)),
  );
  return [
    change("plan", "Preview a TV Profile without changing the TV"),
    change("apply", "Apply a reviewed TV Profile"),
    restore,
  ] as const;
}

export const profileSchemaCommand = Command.make("profile-schema", {}, () =>
  Effect.sync(profileEditorSchema).pipe(
    Effect.flatMap((schema) => Console.log(JSON.stringify(schema, null, 2))),
  ),
).pipe(Command.withDescription("Print the JSON Schema for editing a TV Profile"));

import { readFile } from "node:fs/promises";
import { Console, Effect, Layer } from "effect";
import { CliError, Command, Flag } from "effect/cli";
import { inspection } from "./inspection";
import {
  ProfileInputFailed,
  TvProfile,
  decodeTvProfile,
  profileEditorSchema,
  type PlanReport,
} from "./modules/tv-profile/main";
import type { WebOs } from "./modules/web-os/main";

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

interface PlanCommandInput<R> {
  readonly host: Flag.Flag<string>;
  readonly json: Flag.Flag<boolean>;
  readonly webOsLayer: (host: string) => Layer.Layer<WebOs, never, R>;
}

export function createPlanCommand<R>(input: PlanCommandInput<R>) {
  const { host, json, webOsLayer } = input;
  const profile = Flag.String("profile").pipe(Flag.withDescription("TV Profile JSON file"));
  return Command.make(
    "plan",
    { host: host.pipe(Flag.withDefault("lg-c3")), json, profile },
    ({ json, profile }) =>
      Effect.gen(function* () {
        const desired = yield* readProfile(profile).pipe(
          Effect.catchTag("TvProfile.ProfileInputFailed", ({ reason }) =>
            Effect.gen(function* () {
              if (json) yield* Console.log(JSON.stringify({ error: reason }));
              return yield* new CliError.UserError({ cause: inputDiagnostics[reason] });
            }),
          ),
        );
        const profiles = yield* TvProfile;
        const { report } = yield* profiles
          .plan(desired)
          .pipe(
            Effect.catchTag("WebOs.InspectionFailed", ({ reason }) =>
              inspection.reportFailure({ json, reason }),
            ),
          );
        yield* Console.log(json ? JSON.stringify(report) : format(report));
        if (report.blocked)
          return yield* new CliError.UserError({ cause: "The TV cannot meet a required setting." });
      }),
  ).pipe(
    Command.withDescription("Preview a TV Profile without changing the TV"),
    Command.provide(({ host }) => TvProfile.layerNoDeps.pipe(Layer.provide(webOsLayer(host)))),
  );
}

export const profileSchemaCommand = Command.make("profile-schema", {}, () =>
  Effect.sync(profileEditorSchema).pipe(
    Effect.flatMap((schema) => Console.log(JSON.stringify(schema, null, 2))),
  ),
).pipe(Command.withDescription("Print the JSON Schema for editing a TV Profile"));

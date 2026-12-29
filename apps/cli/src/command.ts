import { homedir } from "node:os";
import { isAbsolute, join } from "node:path";
import { Config, Console, Effect, Layer, Option } from "effect";
import { CliError, Command, Flag } from "effect/cli";
import { performanceCommand } from "./commands/performance";
import { createProfileCommands, profileSchemaCommand } from "./commands/tv-profile";
import { inspection } from "./inspection";
import { RecoveryJournal } from "./modules/recovery-journal/main";
import { TvProfile } from "./modules/tv-profile/main";
import type { WebOs, WebOsDevice } from "./modules/web-os/main";

export function createCommand<R>(
  webOsLayer: (host: string, authorizedDevice?: WebOsDevice) => Layer.Layer<WebOs, never, R>,
) {
  const host = Flag.String("host").pipe(
    Flag.withDescription("OpenSSH host alias or hostname (or set HOMESCREEN_TV_HOST)"),
    Flag.withFallbackConfig(Config.String("HOMESCREEN_TV_HOST")),
    Flag.filter(
      (value) => /^[a-z\d][a-z\d._-]{0,252}$/i.test(value),
      () => "Use an OpenSSH host alias or hostname.",
    ),
  );
  const stateDir = Flag.String("state-dir").pipe(
    Flag.withDescription("Private Recovery Journal directory"),
    Flag.optional,
  );
  const profileLayer = (
    host: string,
    directory: Option.Option<string>,
    authorizedDevice?: WebOsDevice,
  ) => {
    const defaultState = Effect.gen(function* () {
      const override = yield* Config.option(Config.String("HOMESCREEN_STATE_ROOT")).pipe(
        Effect.orDie,
      );
      if (Option.isSome(override)) {
        if (!isAbsolute(override.value))
          return yield* new CliError.UserError({ cause: "Use an absolute HOMESCREEN_STATE_ROOT." });
        return join(override.value, "recovery");
      }
      const xdg = yield* Config.option(Config.String("XDG_STATE_HOME")).pipe(Effect.orDie);
      return join(
        Option.getOrElse(Option.filter(xdg, isAbsolute), () => join(homedir(), ".local", "state")),
        "homescreen",
        "recovery",
      );
    });
    return Layer.unwrap(
      Effect.gen(function* () {
        const path = Option.isSome(directory) ? directory.value : yield* defaultState;
        return TvProfile.layerNoDeps.pipe(
          Layer.provide(
            Layer.merge(webOsLayer(host, authorizedDevice), RecoveryJournal.layer(path)),
          ),
        );
      }),
    );
  };
  const jsonFlag = Flag.Boolean("json").pipe(Flag.withDefault(false));
  const subcommand = (name: "doctor" | "inspect", description: string) =>
    Command.make(name, { host, json: jsonFlag }, ({ json }) =>
      Effect.gen(function* () {
        const profiles = yield* TvProfile;
        const report = yield* profiles.inspect.pipe(
          Effect.catchTag("WebOs.InspectionFailed", ({ reason }) =>
            inspection.reportFailure({ json, reason }),
          ),
        );
        yield* Console.log(json ? JSON.stringify(report) : inspection.format(report));
        if (name === "doctor") yield* inspection.check(report);
      }),
    ).pipe(
      Command.withDescription(description),
      Command.provide(({ host }) => profileLayer(host, Option.none())),
    );
  return Command.make("homescreen").pipe(
    Command.withSubcommands([
      subcommand("doctor", "Check access and required webOS capabilities"),
      subcommand("inspect", "Read webOS device information and capabilities").pipe(
        Command.withSubcommands([performanceCommand({ host, json: jsonFlag, webOsLayer })]),
      ),
      ...createProfileCommands({ host, json: jsonFlag, stateDir, profileLayer }),
      profileSchemaCommand,
    ]),
  );
}

import { Console, Effect, Layer } from "effect";
import { Command, Flag } from "effect/cli";
import { inspection } from "./inspection";
import { TvProfile } from "./modules/tv-profile/main";
import type { WebOs } from "./modules/web-os/main";
import { performanceCommand } from "./performance-command";
import { createPlanCommand, profileSchemaCommand } from "./plan-command";

export function createCommand<R>(webOsLayer: (host: string) => Layer.Layer<WebOs, never, R>) {
  const host = Flag.String("host").pipe(
    Flag.withDescription("OpenSSH host alias or hostname"),
    Flag.filter(
      (value) => /^[a-z\d][a-z\d._-]{0,252}$/i.test(value),
      () => "Use an OpenSSH host alias or hostname.",
    ),
  );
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
      Command.provide(({ host }) => TvProfile.layerNoDeps.pipe(Layer.provide(webOsLayer(host)))),
    );
  return Command.make("homescreen").pipe(
    Command.withSubcommands([
      subcommand("doctor", "Check access and required webOS capabilities"),
      subcommand("inspect", "Read webOS device information and capabilities").pipe(
        Command.withSubcommands([performanceCommand({ host, json: jsonFlag, webOsLayer })]),
      ),
      createPlanCommand({ host, json: jsonFlag, webOsLayer }),
      profileSchemaCommand,
    ]),
  );
}

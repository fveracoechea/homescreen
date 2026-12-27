import { Context, Effect, Layer, type Duration } from "effect";
import type { SshReadFailed } from "./errors";
import { make, type SshProbe, type SshReply } from "./make";
import { systemSettings } from "./system-settings";

export { SshReadFailed } from "./errors";

export type { SshProbe, SshReply } from "./make";

export type { SystemSettingKey } from "./system-settings";

export interface SshShape {
  readonly read: (probe: SshProbe) => Effect.Effect<SshReply, SshReadFailed>;
}

export class Ssh extends Context.Service<Ssh, SshShape>()("homescreen/modules/ssh/Ssh") {
  static readonly systemSettings = systemSettings;

  static readonly ReadTimeout = Context.Reference<Duration.Input>("cli/modules/ssh/ReadTimeout", {
    defaultValue: () => "8 seconds",
  });

  static layer(host: string) {
    return Layer.effect(
      this,
      Effect.flatMap(this.ReadTimeout, (timeout) => make(host, timeout)),
    );
  }
}

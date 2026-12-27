import { Context, Effect, Layer, type Duration, type Redacted } from "effect";
import type { SshReadFailed } from "./errors";
import { make, type SshProbe, type SshReply } from "./make";
import { promotionalListDirectories, type PromotionalListEdit } from "./promotional-apps";
import {
  HostFingerprint,
  systemSettings,
  type SystemSettingCategory,
  type SystemSettingKey,
} from "./system-settings";

export { SshReadFailed } from "./errors";

export type { SshProbe, SshReply } from "./make";

export type { SystemSettingKey } from "./system-settings";

export type { UpdateProbe } from "./update-probes";

export interface WriteSystemSettingInput {
  readonly setting: SystemSettingKey;
  readonly value: boolean;
  readonly device: Redacted.Redacted<string>;
}

export interface SshShape {
  readonly read: (probe: SshProbe) => Effect.Effect<SshReply, SshReadFailed>;
  readonly readSettings?: (
    category: SystemSettingCategory,
    keys: readonly SystemSettingKey[],
  ) => Effect.Effect<SshReply, SshReadFailed>;
  readonly writeSystemSetting?: (
    input: WriteSystemSettingInput,
  ) => Effect.Effect<SshReply, SshReadFailed> | undefined;
  readonly compareAndSwapPromotionalList?: (
    edit: PromotionalListEdit,
  ) => Effect.Effect<void, SshReadFailed>;
}

export class Ssh extends Context.Service<Ssh, SshShape>()("homescreen/modules/ssh/Ssh") {
  static readonly promotionalListDirectories = promotionalListDirectories;

  static readonly systemSettings = systemSettings;

  static readonly HostFingerprint = HostFingerprint;

  static readonly ReadTimeout = Context.Reference<Duration.Input>("cli/modules/ssh/ReadTimeout", {
    defaultValue: () => "8 seconds",
  });

  static layer(host: string, authorizedDevice?: Redacted.Redacted<string>) {
    return Layer.effect(
      this,
      Effect.flatMap(this.ReadTimeout, (timeout) => make(host, timeout, authorizedDevice)),
    );
  }
}

import { Context, Layer, type Effect, type Redacted } from "effect";
import { Ssh } from "../ssh/main";
import type { InspectionFailed, SettingWriteFailed } from "./errors";
import { make } from "./make";
import { preloadSettings } from "./preload-settings";
import { nativePrivacySetting } from "./privacy";
import type { PromotionalSetting } from "./promotional-schemas";
import type { PerformanceObservation, SettingName, SettingObservation } from "./schemas";
import type { UpdateProtectionObservation } from "./update-protection";

export { InspectionFailed, SettingWriteFailed } from "./errors";

export {
  BootId,
  PerformanceObservation,
  PreloadSettingName,
  PrivacySettingName,
  PromotionalMembership,
  SettingName,
  SettingObservation,
} from "./schemas";

export type { PromotionalSetting } from "./promotional-schemas";

export type { UpdateProtectionObservation } from "./update-protection";

interface Unavailable {
  readonly status: "unavailable";
  readonly reason: "missing" | "not-ready" | "denied";
}

interface Unknown {
  readonly status: "unknown";
  readonly reason: "invalid-response" | "read-failed" | "timeout";
}

interface Unsupported {
  readonly status: "unsupported";
  readonly reason: "version" | "api-level";
}

type Capability<A> =
  | ({ readonly status: "available" } & A)
  | ((Unavailable | Unsupported | Unknown) & Partial<A>);

export interface WebOsInspection {
  readonly system:
    | {
        readonly status: "available";
        readonly model: string;
        readonly firmware: string;
        readonly platform: string;
      }
    | Unavailable
    | Unknown;
  readonly homebrewChannel: Capability<{ readonly version: string }>;
  readonly homeChooser: Capability<{
    readonly version: string;
    readonly apiLevel: number;
    readonly root: boolean;
  }>;
}

export interface SettingChange {
  readonly device: WebOsDevice;
  readonly before: boolean;
  readonly value: boolean;
}

export interface WebOsShape {
  readonly inspect: Effect.Effect<WebOsInspection, InspectionFailed>;
  readonly performance: Effect.Effect<PerformanceObservation, InspectionFailed>;
  readonly identify: Effect.Effect<WebOsDevice, InspectionFailed>;
  readonly observeBoot: (device: WebOsDevice) => Effect.Effect<Redacted.Redacted<string> | null>;
  readonly observeUpdateProtection: (
    device: WebOsDevice,
  ) => Effect.Effect<UpdateProtectionObservation>;
  readonly observeSetting: (
    setting: typeof SettingName.Type,
  ) => Effect.Effect<WebOsSettingObservation, InspectionFailed>;
  readonly observeSettings?: (
    device: WebOsDevice,
    settings: readonly (typeof SettingName.Type)[],
  ) => Effect.Effect<
    ReadonlyMap<typeof SettingName.Type, typeof SettingObservation.Type>,
    InspectionFailed
  >;
  readonly setSetting?: (
    setting: typeof SettingName.Type,
    change: SettingChange,
  ) => Effect.Effect<void, SettingWriteFailed> | undefined;
  readonly observePromotionalApps?: Effect.Effect<
    {
      readonly device: WebOsDevice;
      readonly observations: ReadonlyArray<{
        readonly setting: PromotionalSetting;
        readonly observation: typeof SettingObservation.Type;
      }>;
    },
    InspectionFailed
  >;
  readonly setPromotionalMembership?: (
    setting: PromotionalSetting,
    change: SettingChange,
  ) => Effect.Effect<void, SettingWriteFailed>;
}

export type WebOsDevice = Redacted.Redacted<string>;

export interface WebOsSettingObservation {
  readonly device: WebOsDevice;
  readonly observation: typeof SettingObservation.Type;
}

export class WebOs extends Context.Service<WebOs, WebOsShape>()("homescreen/modules/web-os/WebOs") {
  static readonly preloadSettings = preloadSettings;

  static readonly nativePrivacySetting = nativePrivacySetting;

  static readonly HostFingerprint = Ssh.HostFingerprint;

  static readonly layerNoDeps = Layer.effect(this, make);

  static readonly layer = (host: string, authorizedDevice?: WebOsDevice) =>
    WebOs.layerNoDeps.pipe(Layer.provide(Ssh.layer(host, authorizedDevice)));
}

import { Context, Layer, type Effect, type Redacted } from "effect";
import { Ssh } from "../ssh/main";
import type { HomePromotionWriteFailed, InspectionFailed } from "./errors";
import { make } from "./make";
import type { PerformanceObservation } from "./schemas";

export { HomePromotionWriteFailed, InspectionFailed } from "./errors";

export { PerformanceObservation } from "./schemas";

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

export interface HomePromotionChange {
  readonly device: WebOsDevice;
  readonly before: boolean;
  readonly value: boolean;
}

export interface WebOsShape {
  readonly inspect: Effect.Effect<WebOsInspection, InspectionFailed>;
  readonly performance: Effect.Effect<PerformanceObservation, InspectionFailed>;
  readonly identify: Effect.Effect<WebOsDevice, InspectionFailed>;
  readonly observeHomePromotion: Effect.Effect<WebOsProfileObservation, InspectionFailed>;
  readonly setHomePromotion?: (
    change: HomePromotionChange,
  ) => Effect.Effect<void, HomePromotionWriteFailed>;
}

export type WebOsDevice = Redacted.Redacted<string>;

export type HomePromotionObservation =
  | { readonly status: "available"; readonly value: boolean }
  | { readonly status: "unsupported"; readonly reason: "not-supported" }
  | {
      readonly status: "unknown";
      readonly reason: "denied" | "invalid-response" | "read-failed";
    };

export interface WebOsProfileObservation {
  readonly device: WebOsDevice;
  readonly homePromotion: HomePromotionObservation;
}

export class WebOs extends Context.Service<WebOs, WebOsShape>()("homescreen/modules/web-os/WebOs") {
  static readonly layerNoDeps = Layer.effect(this, make);

  static readonly layer = (host: string) => WebOs.layerNoDeps.pipe(Layer.provide(Ssh.layer(host)));
}

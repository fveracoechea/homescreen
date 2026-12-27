import { Schema } from "effect";
import { PreloadSummary, PreloadTarget, preloadSettings } from "./preload-settings";

export { PromotionalMembership } from "./promotional-schemas";

export const BootId = Schema.String.check(
  Schema.isPattern(/^[\da-f]{8}-[\da-f]{4}-4[\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}$/),
);

export const PrivacySettingName = Schema.Literals([
  "promotions",
  "adCookie",
  "livePlus",
  "welcomeFeature",
  "sportsAlarm",
  "livePromotion",
  "webOSPromotionVideo",
  "promotionStreamer",
  "contentRecommendation",
  "handsFreeVoice",
]);

export const PreloadSettingName = Schema.TemplateLiteral([
  "preloading.",
  PreloadTarget,
  ".",
  Schema.Literals(["persistent", "runtime"]),
]);

export const SettingName = Schema.Literals([
  ...PrivacySettingName.literals,
  ...preloadSettings.map(({ setting }) => setting),
  "autoUpdate",
  "homebrewBlockUpdates",
]);

export const SettingObservation = Schema.Union([
  Schema.Struct({ status: Schema.Literal("available"), value: Schema.Boolean }),
  Schema.Struct({
    status: Schema.Literal("unsupported"),
    reason: Schema.Literals([
      "not-supported",
      "voice-not-separable",
      "missing-block-list",
      "app-not-installed",
    ]),
  }),
  Schema.Struct({
    status: Schema.Literal("unsupported"),
    reason: Schema.Literal("irreversible-side-effects"),
    current: Schema.optionalKey(Schema.Boolean),
  }),
  Schema.Struct({
    status: Schema.Literal("unknown"),
    reason: Schema.Literals(["denied", "invalid-response", "read-failed"]),
  }),
  Schema.Struct({
    status: Schema.Literal("conflict"),
    reason: Schema.Literals([
      "conflicting-values",
      "invalid-block-lists",
      "ambiguous-block-lists",
      "regional-list-changed",
    ]),
  }),
]);

const Version = Schema.String.check(Schema.isPattern(/^\d{1,2}\.\d{1,2}\.\d{1,2}$/));
const Model = Schema.String.check(
  Schema.isPattern(/^(?:OLED)?\d{2}[A-Z][A-Z\d]{2,17}(?:\.[A-Z\d]{1,8})?$/),
);

export const LunaFailure = Schema.Struct({
  returnValue: Schema.Literal(false),
  errorCode: Schema.optionalKey(Schema.Union([Schema.String, Schema.Finite])),
  errorText: Schema.optionalKey(Schema.String),
});

export const SystemReply = Schema.fromJsonString(
  Schema.Union([
    Schema.Struct({
      returnValue: Schema.Literal(true),
      modelName: Model,
      firmwareVersion: Version,
      sdkVersion: Version,
    }),
    LunaFailure,
  ]),
);

export const HomebrewManifest = Schema.fromJsonString(
  Schema.Struct({ id: Schema.Literal("org.webosbrew.hbchannel"), version: Version }),
);

export const HomebrewConfiguration = Schema.fromJsonString(
  Schema.Union([
    Schema.Struct({ returnValue: Schema.Literal(true), root: Schema.Boolean }),
    LunaFailure,
  ]),
);

export const HomeChooserReply = Schema.fromJsonString(
  Schema.Union([
    Schema.Struct({
      returnValue: Schema.Literal(true),
      version: Version,
      apiVersion: Schema.Int.check(Schema.isGreaterThanOrEqualTo(1)),
      root: Schema.Boolean,
    }),
    LunaFailure,
  ]),
);

export const UserId = Schema.Trim.check(Schema.isPattern(/^\d{1,10}$/));

export const OnOff = Schema.Literals(["on", "off"]);

export const SystemSettingReply = Schema.fromJsonString(
  Schema.Union([
    Schema.Struct({
      returnValue: Schema.Literal(true),
      category: Schema.optionalKey(Schema.String),
      settings: Schema.Record(Schema.String, Schema.Unknown),
    }),
    LunaFailure,
  ]),
);

export type LunaFailure = typeof LunaFailure.Type;

export const AppId = Schema.String.check(Schema.isPattern(/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,127}$/));

export const InstalledReply = Schema.fromJsonString(
  Schema.Union([
    Schema.Struct({
      returnValue: Schema.Literal(true),
      apps: Schema.Array(Schema.Struct({ id: AppId })),
    }),
    LunaFailure,
  ]),
);

const Quantity = Schema.NullOr(Schema.Finite.check(Schema.isGreaterThanOrEqualTo(0)));
const PreloadPolicy = Schema.Struct({
  appId: AppId,
  enabled: Schema.Boolean,
  allowed: Schema.NullOr(Schema.Boolean),
});

export const PerformanceObservation = Schema.Struct({
  deviceIdentity: Schema.NullOr(Schema.String.check(Schema.isPattern(/^[0-9a-f]{64}$/))),
  system: Schema.NullOr(Schema.Struct({ model: Model, firmware: Version, platform: Version })),
  availableMemory: Quantity,
  swapUsed: Quantity,
  swapTotal: Quantity,
  uptime: Quantity,
  varAvailable: Quantity,
  mediaAvailable: Quantity,
  osProcessCount: Schema.NullOr(Schema.Int.check(Schema.isGreaterThanOrEqualTo(0))),
  runningApps: Schema.NullOr(Schema.Array(AppId)),
  preloadPolicies: Schema.NullOr(Schema.Array(PreloadPolicy)),
  preloadSummary: Schema.optionalKey(Schema.Array(PreloadSummary)),
});

export type PerformanceObservation = typeof PerformanceObservation.Type;

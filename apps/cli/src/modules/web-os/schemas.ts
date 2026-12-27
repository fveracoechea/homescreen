import { Schema } from "effect";

const Version = Schema.String.check(Schema.isPattern(/^\d{1,2}\.\d{1,2}\.\d{1,2}$/));
const Model = Schema.String.check(
  Schema.isPattern(/^(?:OLED)?\d{2}[A-Z][A-Z\d]{2,17}(?:\.[A-Z\d]{1,8})?$/),
);

const LunaFailure = Schema.Struct({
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

export const HomePromotionReply = Schema.fromJsonString(
  Schema.Union([
    Schema.Struct({
      returnValue: Schema.Literal(true),
      settings: Schema.Struct({
        homePromotion: Schema.optionalKey(Schema.Literals(["on", "off"])),
      }),
    }),
    LunaFailure,
  ]),
);

export type LunaFailure = typeof LunaFailure.Type;

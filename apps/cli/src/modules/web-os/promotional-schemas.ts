import { Schema } from "effect";

export const PromotionalTarget = Schema.Literals([
  "advertisingApp",
  "brandShop",
  "storeDemo",
  "syncDemo",
]);

export const PromotionalListKind = Schema.Literals(["application", "system"]);

export const Region = Schema.String.check(Schema.isPattern(/^[A-Za-z0-9][A-Za-z0-9_.-]{0,31}$/));

export const PromotionalMembership = Schema.TemplateLiteralParser([
  "applications.",
  PromotionalListKind,
  ".",
  PromotionalTarget,
  ".",
  Schema.Union([Region, Schema.Literal("-")]),
]);

export const BlockListDocument = Schema.fromJsonString(Schema.JsonObject);

export type PromotionalSetting = typeof PromotionalMembership.Encoded;

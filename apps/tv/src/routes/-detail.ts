import { Schema } from "effect";

export const detailSearch = Schema.toStandardSchemaV1(
  Schema.Struct({ returnTo: Schema.optionalKey(Schema.String) }),
);

export const isMediaId = Schema.is(Schema.String.check(Schema.isPattern(/^[1-9]\d{0,8}$/)));

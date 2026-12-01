import { MediaIdText } from "@homescreen/contracts/media/main";
import { Schema } from "effect";

export const detailSearch = Schema.toStandardSchemaV1(
  Schema.Struct({ returnTo: Schema.optionalKey(Schema.String) }),
);

export const isMediaId = Schema.is(MediaIdText);

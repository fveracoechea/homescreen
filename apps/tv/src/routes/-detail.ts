import { MediaIdText } from "@homescreen/contracts/media/main";
import { Schema } from "effect";

const searchSchema = Schema.Struct({ returnTo: Schema.optionalKey(Schema.String) });

export type DetailSearch = typeof searchSchema.Type;

export const detailSearch = Schema.toStandardSchemaV1(searchSchema);

export const isMediaId = Schema.is(MediaIdText);

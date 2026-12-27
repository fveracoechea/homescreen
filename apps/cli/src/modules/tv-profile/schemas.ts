import { Schema } from "effect";

const strict = { onExcessProperty: "error" } as const;

const Preference = Schema.Union([
  Schema.Boolean,
  Schema.Struct({ value: Schema.Boolean, required: Schema.Boolean }),
]);

const DisablePreload = Schema.Union([
  Schema.Literal(false),
  Schema.Struct({ value: Schema.Literal(false), required: Schema.Boolean }),
]);

const TvProfileSchema = Schema.Struct({
  version: Schema.Literal(1),
  applications: Schema.optionalKey(
    Schema.Struct({
      hidePromotionalApps: Schema.optionalKey(Preference),
    }),
  ),
  privacy: Schema.optionalKey(
    Schema.Struct({
      promotions: Schema.optionalKey(
        Preference.annotate({ description: "Home Promotion. Omit to leave it unmanaged." }),
      ),
      adCookie: Schema.optionalKey(
        Preference.annotate({ description: "Advertising cookies. Requires device support." }),
      ),
      livePlus: Schema.optionalKey(
        Preference.annotate({ description: "Live Plus. Requires device support." }),
      ),
    }),
  ),
  preloading: Schema.optionalKey(
    Schema.Struct({
      browser: Schema.optionalKey(DisablePreload),
      assistant: Schema.optionalKey(DisablePreload),
      tips: Schema.optionalKey(DisablePreload),
    }),
  ),
}).annotate({ title: "Homescreen TV Profile" });

export type Profile = typeof TvProfileSchema.Type;

const TvProfileJson = Schema.fromJsonString(TvProfileSchema);

export function decodeTvProfile(source: string) {
  return Schema.decodeEffect(TvProfileJson)(source, strict);
}

export function profileEditorSchema() {
  const { schema, definitions } = Schema.toJsonSchemaDocument(TvProfileSchema, strict);
  return { $schema: "https://json-schema.org/draft/2020-12/schema", ...schema, $defs: definitions };
}

import { Schema } from "effect";
import { Privacy } from "./privacy";

const strict = { onExcessProperty: "error" } as const;

export const DnsEvidence = Schema.Literals(["blocked", "resolved", "mixed"]);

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
  enforcement: Schema.optionalKey(
    Schema.Struct({
      afterBoot: Schema.Literals(["manual", "deferred"]).annotate({
        description:
          "Request deferred enforcement; falls back to explicit apply without validated hardware evidence.",
      }),
    }),
  ),
  applications: Schema.optionalKey(
    Schema.Struct({
      hidePromotionalApps: Schema.optionalKey(Preference),
    }),
  ),
  privacy: Schema.optionalKey(Privacy),
  updates: Schema.optionalKey(
    Schema.Struct({
      firmware: Schema.optionalKey(
        Schema.Boolean.annotate({
          description: "Allow automatic firmware updates. Omit to leave update settings unmanaged.",
        }),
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

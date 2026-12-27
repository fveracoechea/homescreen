import { Schema } from "effect";
import { Privacy } from "./privacy";

const strict = { onExcessProperty: "error" } as const;

const TvProfileSchema = Schema.Struct({
  version: Schema.Literal(1),
  privacy: Schema.optionalKey(Privacy),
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

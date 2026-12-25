import { Schema } from "effect";

const decodeFields = Schema.decodeUnknownSync(Schema.Record(Schema.String, Schema.Unknown));
const isTypeList = Schema.is(Schema.Array(Schema.String));

export function preserveIntegers(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(preserveIntegers);
  if (value === null || typeof value !== "object") return value;
  const result = Object.fromEntries(
    Object.entries(decodeFields(value)).map(([key, child]) => [key, preserveIntegers(child)]),
  );
  if (result.type === "integer") {
    result.multipleOf ??= 1;
    result.minimum ??= Number.MIN_SAFE_INTEGER;
    result.maximum ??= Number.MAX_SAFE_INTEGER;
  }
  const types = result.type;
  if (isTypeList(types) && types.includes("integer")) {
    delete result.type;
    result.anyOf = types.map((type) => preserveIntegers({ type }));
  }
  return result;
}

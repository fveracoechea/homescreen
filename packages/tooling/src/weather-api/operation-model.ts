import { defineTransformer } from "orval";
import { z } from "zod";

const Fields = z.record(z.string(), z.unknown());
const TypeList = z.array(z.string());

/** Orval's Effect generator emits the same schema for numbers and integers. */
function preserveIntegers(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(preserveIntegers);
  if (value === null || typeof value !== "object") return value;
  const result = Object.fromEntries(
    Object.entries(Fields.parse(value)).map(([key, child]) => [key, preserveIntegers(child)]),
  );
  if (result.type === "integer") {
    result.multipleOf ??= 1;
    result.minimum ??= Number.MIN_SAFE_INTEGER;
    result.maximum ??= Number.MAX_SAFE_INTEGER;
  }
  const types = TypeList.safeParse(result.type);
  if (types.success && types.data.includes("integer")) {
    delete result.type;
    result.anyOf = types.data.map((type) => preserveIntegers({ type }));
  }
  return result;
}

export const transformDocument = defineTransformer((spec) =>
  Object.assign(spec, preserveIntegers(spec)),
);

import { z } from "zod";

/** Object members admit `undefined` so optional contract fields still count as JSON. */
export type Json = string | number | boolean | null | readonly Json[] | JsonObject;

export interface JsonObject {
  readonly [key: string]: Json | undefined;
}

export function isJsonObject(value: Json): value is JsonObject {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isJson(value: unknown): value is Json {
  const pending = [value];
  while (pending.length > 0) {
    const item = pending.pop();
    if (item === null) continue;
    switch (typeof item) {
      case "string":
      case "number":
      case "boolean":
        break;
      case "object":
        for (const member of Object.values(item)) pending.push(member);
        break;
      case "bigint":
      case "function":
      case "symbol":
      case "undefined":
        return false;
    }
  }
  return true;
}

/** Decodes JSON text; a syntax error becomes an issue. `JsonString.pipe(Event)` */
export const JsonString = z.string().transform((text, ctx): Json => {
  try {
    const value: unknown = JSON.parse(text);
    if (isJson(value)) return value;
    throw new Error("Invalid JSON");
  } catch {
    ctx.addIssue("Invalid JSON");
    return z.NEVER;
  }
});

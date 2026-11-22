import { z } from "zod";

/** Object members admit `undefined` so optional contract fields still count as JSON. */
export type Json = string | number | boolean | null | readonly Json[] | JsonObject;

export interface JsonObject {
  readonly [key: string]: Json | undefined;
}

export function isJsonObject(value: Json): value is JsonObject {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** Decodes JSON text; a syntax error becomes an issue. `JsonString.pipe(Event)` */
export const JsonString = z.string().transform((text, ctx): Json => {
  try {
    return JSON.parse(text);
  } catch {
    ctx.addIssue("Invalid JSON");
    return z.NEVER;
  }
});

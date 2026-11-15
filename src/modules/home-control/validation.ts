import { z } from "zod";

// Evaluate this dependency before the shared schemas, including their object constructors.
z.config({ jitless: true });

export function plainInput(value: unknown) {
  if (
    Object.getPrototypeOf(value) !== Object.prototype ||
    Object.getOwnPropertyNames(value).length !== Object.keys(value ?? {}).length ||
    Object.getOwnPropertySymbols(value).length !== 0
  )
    return undefined;
  if (
    !Object.values(Object.getOwnPropertyDescriptors(value)).every((property) => "value" in property)
  )
    return undefined;
  return value;
}

export const configuration = z.preprocess(
  plainInput,
  z.strictObject({
    mode: z.literal("synthetic"),
    origin: z.url().refine((value) => {
      const url = new URL(value);
      return url.protocol === "https:" && url.hostname === "127.0.0.1" && value === url.origin;
    }),
    credential: z.string().regex(/^[a-z0-9-]{1,32}\.[A-Za-z0-9_-]{32,128}$/),
    totalMs: z.int().min(1).max(5000).default(1500),
    bodyMs: z.int().min(1).max(2000).default(500),
  }),
);

export type Configuration = z.output<typeof configuration>;

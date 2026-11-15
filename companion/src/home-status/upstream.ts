import { createFetch, createSchema } from "@better-fetch/fetch";
import { z } from "zod";
import { Http } from "../http/main";
import type { CompanionConfig } from "../config";

function create(settings: CompanionConfig["upstream"], entity: string) {
  const schema = createSchema(
    {
      "@get/api/states/:entity": {
        params: z.strictObject({ entity: z.literal(entity) }),
        output: z.strictObject({
          entity_id: z.literal(entity),
          state: z
            .string()
            .min(1)
            .max(256)
            .refine((state) => !state.includes(settings.token)),
        }),
      },
    },
    // Stryker disable next-line ObjectLiteral: Strictness constrains inferred route keys; this private operation always calls its fixed route.
    {
      // Stryker disable next-line BooleanLiteral: Strict route inference is compiler-verified; no public caller can supply another route.
      strict: true,
    },
  );
  const client = createFetch({
    baseURL: settings.origin,
    schema,
    // Stryker disable next-line BooleanLiteral: The bounded transport already rejects HTTP errors; this also preserves the inferred success-only return type.
    throw: true,
    retry: 0,
    headers: { authorization: `Bearer ${settings.token}` },
    customFetchImpl: Http.createTransport({
      origin: settings.origin,
      totalMs: settings.totalMs,
      bodyMs: settings.bodyMs,
      maxSuccessBytes: 2048,
      maxErrorBytes: 512,
      ...(settings.ca ? { ca: settings.ca } : {}),
    }),
  });
  return async function read(signal?: AbortSignal) {
    try {
      return await client("@get/api/states/:entity", { params: { entity }, signal });
    } catch {
      throw new Error("Status upstream unavailable");
    }
  };
}

export const upstream = { create };

import { createFetch } from "@better-fetch/fetch";
import { fetchSchema } from "../../lib/fetch-schema";
import { Http } from "../http/main";
import type { HostSettings } from "../config/main";

interface UpstreamInput {
  settings: HostSettings["upstream"];
  entity: string;
}

export const upstream = {
  create(input: UpstreamInput) {
    const { settings, entity } = input;
    const client = createFetch({
      baseURL: settings.origin,
      schema: fetchSchema,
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
    return async function read(input: { signal?: AbortSignal | undefined }) {
      try {
        const result = await client("@get/api/states/:entity", {
          params: { entity },
          signal: input.signal,
        });
        if (result.entity_id !== entity || result.state.includes(settings.token)) throw new Error();
        return result;
      } catch {
        throw new Error("Status upstream unavailable");
      }
    };
  },
};

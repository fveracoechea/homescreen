import { createFetch, createSchema } from "@better-fetch/fetch";
import { upstreamRoutes } from "./schemas";
import { Http } from "../http/main";
import type { HostSettings } from "../config/main";

interface UpstreamInput {
  settings: HostSettings["upstream"];
  entity: string;
  signal?: AbortSignal | undefined;
}

const client = createFetch({
  schema: createSchema(upstreamRoutes, { strict: true }),
  // Stryker disable next-line BooleanLiteral: The bounded transport already rejects HTTP errors; this also preserves the inferred success-only return type.
  throw: true,
  retry: 0,
});

// Each immutable runtime configuration owns its transport without retaining stopped listeners.
const transports = new WeakMap<HostSettings["upstream"], ReturnType<typeof Http.createTransport>>();

export async function readUpstream(input: UpstreamInput) {
  const { settings, entity, signal } = input;
  try {
    let transport = transports.get(settings);
    if (!transport) {
      transport = Http.createTransport({
        origin: settings.origin,
        totalMs: settings.totalMs,
        bodyMs: settings.bodyMs,
        maxSuccessBytes: 2048,
        maxErrorBytes: 512,
        ...(settings.ca ? { ca: settings.ca } : {}),
      });
      transports.set(settings, transport);
    }
    const result = await client("@get/api/states/:entity", {
      baseURL: settings.origin,
      headers: { authorization: `Bearer ${settings.token}` },
      customFetchImpl: transport,
      params: { entity },
      signal,
    });
    if (result.entity_id !== entity || result.state.includes(settings.token)) throw new Error();
    return result;
  } catch {
    throw new Error("Status upstream unavailable");
  }
}

import { createFetch, createSchema } from "@better-fetch/fetch";
import type { z } from "zod";
import { Http } from "../http/main";
import { config, type ActionSettings } from "./config";
import { actionOutput, actionRequest, pressInput, pressRoutes } from "./schemas";

export type { ActionSettings } from "./config";

export interface ActionInput {
  settings: ActionSettings | undefined;
  request: Request;
  isCurrent: () => boolean;
}

const client = createFetch({
  schema: createSchema(pressRoutes, { strict: true }),
  throw: true,
  retry: 0,
});

// Runtime settings own the transport lifetime, not admission or submission state.
const transports = new WeakMap<ActionSettings, ReturnType<typeof Http.createTransport>>();

export const Actions = {
  async execute(input: ActionInput): Promise<z.output<typeof actionOutput>> {
    const { settings, request, isCurrent } = input;
    let submitted = false;
    try {
      const url = new URL(request.url);
      actionRequest.parse({
        method: request.method,
        path: url.pathname,
        query: Object.fromEntries(url.searchParams),
        body: request.body,
      });
      if (!settings) return { outcome: "not_submitted" };
      let transport = transports.get(settings);
      if (!transport) {
        transport = Http.createTransport({
          origin: settings.origin,
          postPath: "/api/services/input_button/press",
          totalMs: settings.totalMs,
          bodyMs: settings.bodyMs,
          maxSuccessBytes: 512,
          maxErrorBytes: 512,
          ...(settings.ca ? { ca: settings.ca } : {}),
        });
        transports.set(settings, transport);
      }
      await client("@post/api/services/input_button/press", {
        baseURL: settings.origin,
        headers: { authorization: `Bearer ${settings.token}` },
        body: pressInput.parse({ entity_id: settings.entity }),
        signal: request.signal,
        customFetchImpl: (input, init) => {
          if (submitted || request.signal.aborted || !isCurrent()) throw new Error();
          // Revocation cannot undo a submission after this boundary (ADR-0006).
          submitted = true;
          return transport(input, init);
        },
      });
      if (request.signal.aborted) throw new Error();
      return actionOutput.parse({ outcome: "accepted" });
    } catch {
      return { outcome: submitted ? "unknown" : "not_submitted" };
    }
  },
  parseConfig(input: unknown) {
    return config.parse(input);
  },
};

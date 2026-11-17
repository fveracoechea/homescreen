import { createFetch, createSchema } from "@better-fetch/fetch";
import type { z } from "zod";
import { Http } from "../../../companion/src/http/main";
import { config } from "./config";
import { actionOutput, actionRequest, pressInput, pressRoutes } from "./schemas";

function create(input: unknown) {
  const settings = input === undefined ? undefined : config.parse(input);
  const transport =
    settings &&
    Http.createTransport({
      origin: settings.origin,
      postPath: "/api/services/input_button/press",
      totalMs: settings.totalMs,
      bodyMs: settings.bodyMs,
      maxSuccessBytes: 512,
      maxErrorBytes: 512,
      ...(settings.ca ? { ca: settings.ca } : {}),
    });

  async function execute(
    request: Request,
    isCurrent: () => boolean,
  ): Promise<z.output<typeof actionOutput>> {
    let submitted = false;
    try {
      const url = new URL(request.url);
      actionRequest.parse({
        method: request.method,
        path: url.pathname,
        query: Object.fromEntries(url.searchParams),
        body: request.body,
      });
      if (!settings || !transport) return { outcome: "not_submitted" };
      const client = createFetch({
        baseURL: settings.origin,
        schema: createSchema(pressRoutes, { strict: true }),
        throw: true,
        retry: 0,
        headers: { authorization: `Bearer ${settings.token}` },
        customFetchImpl: (input, init) => {
          if (submitted || request.signal.aborted || !isCurrent()) throw new Error();
          // Revocation cannot undo a submission after this boundary (ADR-0006).
          submitted = true;
          return transport(input, init);
        },
      });
      await client("@post/api/services/input_button/press", {
        body: pressInput.parse({ entity_id: settings.entity }),
        signal: request.signal,
      });
      if (request.signal.aborted) throw new Error();
      return actionOutput.parse({ outcome: "accepted" });
    } catch {
      return { outcome: submitted ? "unknown" : "not_submitted" };
    }
  }
  return { execute };
}

export const Actions = { create, parseConfig: config.parse };

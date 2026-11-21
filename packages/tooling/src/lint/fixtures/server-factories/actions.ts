// Public interface snapshot: ab9f709^:apps/server/src/modules/actions/main.ts
export const Actions = {
  /** Reuses the configured client; admission and submission state belong to each invocation. */
  create(settings: ActionSettings | undefined) {
    const transport = settings
      ? Http.createTransport({
          origin: settings.origin,
          postPath: "/api/services/input_button/press",
          totalMs: settings.totalMs,
          bodyMs: settings.bodyMs,
          maxSuccessBytes: 512,
          maxErrorBytes: 512,
          ...(settings.ca ? { ca: settings.ca } : {}),
        })
      : undefined;
    const client = settings
      ? createFetch({
          baseURL: settings.origin,
          schema: fetchSchema,
          throw: true,
          retry: 0,
          headers: { authorization: `Bearer ${settings.token}` },
        })
      : undefined;
    return {
      async execute(input: ActionInput): Promise<z.output<typeof actionOutput>> {
        const { request, isCurrent } = input;
        let submitted = false;
        try {
          const url = new URL(request.url);
          actionRequest.parse({
            method: request.method,
            path: url.pathname,
            query: Object.fromEntries(url.searchParams),
            body: request.body,
          });
          if (!settings || !client || !transport) return { outcome: "not_submitted" };
          await client("@post/api/services/input_button/press", {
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
    };
  },
  parseConfig(input: unknown) {
    return config.parse(input);
  },
};

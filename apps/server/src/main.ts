import { Hono, type MiddlewareHandler } from "hono";
import type { z } from "zod";
import { validator } from "hono/validator";
import { logger } from "hono/logger";
import type { Bindings } from "./bindings";
import { statusOutput, statusQuery } from "@homescreen/contracts/home-status/schemas";
import { healthOutput } from "./modules/health/schemas";
import { HomeStatus } from "./modules/home-status/main";
import { Actions } from "./modules/actions/main";
import { Access } from "./modules/access/main";
import { Recommendations } from "./modules/recommendations/main";

// Hono's default query inference widens a never-valued record to arbitrary strings.
const noQuery: MiddlewareHandler<
  { Bindings: Bindings },
  string,
  { in: { query: z.input<typeof statusQuery> }; out: { query: z.output<typeof statusQuery> } }
> = validator("query", (value) => statusQuery.parse(value));

// A default export with fetch makes Bun open an additional, unbounded HTTP listener.
export const app = new Hono<{ Bindings: Bindings }>()
  // Hono includes query values in its path text; they are not request metadata.
  .use(logger((message) => console.log(message.replace(/[?#]\S*/g, ""))))
  .use("*", async (context, next) => {
    const admission = Access.admit(context.env.access, context.req.raw);
    for (const [name, value] of admission.headers) context.header(name, value);
    if (admission.status !== 200)
      return admission.status === 204
        ? context.body(null, 204)
        : context.text("Request denied", admission.status);
    await next();
  })
  .onError((_error, context) =>
    context.text("Request failed", 500, { "cache-control": "no-store" }),
  )
  .get("/health", noQuery, (context) =>
    context.json(healthOutput.parse({ availability: "available", version: 1 }), 200),
  )
  .get("/status/primary", noQuery, async (context) => {
    const status = await HomeStatus.read({
      settings: context.env.settings.host,
      key: "primary",
      signal: context.req.raw.signal,
    });
    return context.json(statusOutput.parse(status), 200);
  })
  .get("/recommendations/movies", noQuery, async (context) => {
    const recommendations = await Recommendations.read(context.env.recommendations, {
      request: context.req.raw,
      isCurrent: () => Access.admit(context.env.access, context.req.raw).status === 200,
    });
    return context.json(recommendations, 200);
  })
  .post("/actions/synthetic-press", noQuery, async (context) => {
    const action = await Actions.execute({
      settings: context.env.settings.action,
      request: context.req.raw,
      isCurrent: () => Access.admit(context.env.access, context.req.raw).status === 200,
    });
    return context.json(action, 200);
  });

export type AppType = typeof app;

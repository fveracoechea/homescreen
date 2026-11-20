import { Hono } from "hono";
import { logger } from "hono/logger";
import { validator } from "hono/validator";
import {
  catalogQuery,
  filmParams,
  filmQuery,
  discoveryQuery,
} from "@homescreen/contracts/media-catalog/schemas";
import type { MediaCatalog } from "./modules/media-catalog/main";

export interface MediaBindings {
  media: ReturnType<typeof MediaCatalog.create>;
}

export const mediaApp = new Hono<{ Bindings: MediaBindings }>()
  .basePath("/media")
  .use(logger((message) => console.log(message.replace(/[?#]\S*/g, ""))))
  .onError((_error, context) => context.json({ error: "Movie data is unavailable" }, 503))
  .get(
    "/discovery",
    validator("query", (value, context) => {
      const parsed = discoveryQuery.safeParse(value);
      return parsed.success ? parsed.data : context.json({ error: "Invalid discovery query" }, 400);
    }),
    async (context) =>
      context.json(
        await context.env.media.discovery({
          ...context.req.valid("query"),
          signal: context.req.raw.signal,
        }),
      ),
  )
  .get(
    "/catalog",
    validator("query", (value, context) => {
      const parsed = catalogQuery.safeParse(value);
      return parsed.success ? parsed.data : context.json({ error: "Invalid catalog query" }, 400);
    }),
    async (context) =>
      context.json(
        await context.env.media.catalog({
          ...context.req.valid("query"),
          signal: context.req.raw.signal,
        }),
      ),
  )
  .get(
    "/movies/:id",
    validator("param", (value, context) => {
      const parsed = filmParams.safeParse(value);
      return parsed.success ? parsed.data : context.json({ error: "Invalid film" }, 400);
    }),
    validator("query", (value, context) => {
      const parsed = filmQuery.safeParse(value);
      return parsed.success ? parsed.data : context.json({ error: "Invalid region" }, 400);
    }),
    async (context) =>
      context.json(
        await context.env.media.film({
          ...context.req.valid("param"),
          ...context.req.valid("query"),
          signal: context.req.raw.signal,
        }),
      ),
  );

export type MediaAppType = typeof mediaApp;

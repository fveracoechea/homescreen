import { Hono } from "hono";
import { logger } from "hono/logger";
import { cors } from "hono/cors";
import { validator } from "hono/validator";
import {
  CatalogQuery,
  FilmParams,
  FilmQuery,
  DiscoveryQuery,
  ShowParams,
  ShowQuery,
} from "@homescreen/contracts/media-catalog/schemas";
import { WeatherOutput } from "@homescreen/contracts/weather/schemas";
import { MediaCatalog } from "./modules/media-catalog/main";
import { Weather } from "./modules/weather/main";
import { Env } from "./env";

export const mediaApp = new Hono()
  .basePath("/media")
  .use(cors({ origin: "*", allowMethods: ["GET", "OPTIONS"], credentials: false }))
  .use(logger((message) => console.log(message.replace(/[?#]\S*/g, ""))))
  .use(async (context, next) => {
    await next();
    context.header("cache-control", "no-store");
    context.header("x-content-type-options", "nosniff");
  })
  .onError((_error, context) => context.json({ error: "Movie data is unavailable" }, 503))
  .get("/weather", async (context) => {
    try {
      return context.json(WeatherOutput.parse({ weather: await Weather.current() }));
    } catch {
      return context.json({ error: "Weather is unavailable" }, 503);
    }
  })
  .get(
    "/discovery",
    validator("query", (value, context) => {
      const parsed = DiscoveryQuery.safeParse(value);
      return parsed.success ? parsed.data : context.json({ error: "Invalid discovery query" }, 400);
    }),
    async (context) =>
      context.json(
        await MediaCatalog.discovery({
          ...context.req.valid("query"),
          signal: context.req.raw.signal,
        }),
      ),
  )
  .get(
    "/catalog",
    validator("query", (value, context) => {
      const parsed = CatalogQuery.safeParse(value);
      return parsed.success ? parsed.data : context.json({ error: "Invalid catalog query" }, 400);
    }),
    async (context) =>
      context.json(
        await MediaCatalog.catalog({
          ...context.req.valid("query"),
          signal: context.req.raw.signal,
        }),
      ),
  )
  .get(
    "/tv/:id",
    validator("param", (value, context) => {
      const parsed = ShowParams.safeParse(value);
      return parsed.success ? parsed.data : context.json({ error: "Invalid TV show" }, 400);
    }),
    validator("query", (value, context) => {
      const parsed = ShowQuery.safeParse(value);
      return parsed.success ? parsed.data : context.json({ error: "Invalid region" }, 400);
    }),
    async (context) =>
      context.json(
        await MediaCatalog.show({
          ...context.req.valid("param"),
          ...context.req.valid("query"),
          signal: context.req.raw.signal,
        }),
      ),
  )
  .get(
    "/movies/:id",
    validator("param", (value, context) => {
      const parsed = FilmParams.safeParse(value);
      return parsed.success ? parsed.data : context.json({ error: "Invalid film" }, 400);
    }),
    validator("query", (value, context) => {
      const parsed = FilmQuery.safeParse(value);
      return parsed.success ? parsed.data : context.json({ error: "Invalid region" }, 400);
    }),
    async (context) =>
      context.json(
        await MediaCatalog.film({
          ...context.req.valid("param"),
          ...context.req.valid("query"),
          signal: context.req.raw.signal,
        }),
      ),
  );

export type MediaAppType = typeof mediaApp;

if (import.meta.main) {
  const server = Bun.serve({
    hostname: Env.MEDIA_HOST,
    port: Env.MEDIA_PORT,
    maxRequestBodySize: 0,
    fetch: mediaApp.fetch,
  });
  console.log(`Movie API: ${server.url.href}`);
}

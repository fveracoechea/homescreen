import { Hono } from "hono";
import { logger } from "hono/logger";
import { cors } from "hono/cors";
import { validator } from "hono/validator";
import { bodyLimit } from "hono/body-limit";
import { Effect, Layer, ManagedRuntime } from "effect";
import { HttpRouter } from "effect/http";
import { RpcSerialization, RpcServer } from "effect/rpc";
import { MediaNotFound, MediaRpcs, MediaUnavailable } from "@homescreen/contracts/media/main";
import {
  CatalogQuery,
  FilmParams,
  FilmQuery,
  DiscoveryQuery,
  ShowParams,
  ShowQuery,
} from "@homescreen/contracts/media-catalog/schemas";
import { MediaCatalog } from "./modules/media-catalog/main";
import { Weather } from "./modules/weather/main";
import { Env } from "./env";
import { admitRpc } from "./rpc-http";
import { discoveryHandler } from "./discovery-rails-rpc";
import { handleShow } from "./show-rpc";
import { readWeatherRpc } from "./weather-rpc";

// The retained GET and RPC use the same weather cache.
const memoMap = Layer.makeMemoMapUnsafe();
const weatherRuntime = ManagedRuntime.make(Weather.layer, { memoMap });

const mediaHandlers = MediaRpcs.toLayer(
  Effect.gen(function* () {
    const catalog = yield* MediaCatalog;
    const weather = yield* Weather;
    return MediaRpcs.of({
      Discovery: discoveryHandler(catalog.discovery),
      Film: (input) =>
        catalog.film(input).pipe(
          Effect.catch(
            Effect.fnUntraced(function* (error) {
              if (error.reason === "not-found") return yield* new MediaNotFound({ id: input.id });
              yield* Effect.logWarning("Film unavailable", error.reason);
              return yield* new MediaUnavailable();
            }),
          ),
          Effect.catchDefect(
            Effect.fnUntraced(function* () {
              yield* Effect.logError("Film unavailable: defect");
              return yield* new MediaUnavailable();
            }),
          ),
        ),
      Catalog: (input) =>
        catalog.catalog(input).pipe(
          Effect.tapError((error) => Effect.logWarning("Catalog unavailable", error.reason)),
          Effect.mapError(() => new MediaUnavailable()),
          Effect.catchDefect(
            Effect.fnUntraced(function* () {
              yield* Effect.logError("Catalog unavailable: defect");
              return yield* new MediaUnavailable();
            }),
          ),
        ),
      TrendingToday: () =>
        catalog.trendingToday.pipe(
          Effect.tapError((error) => Effect.logWarning("TrendingToday unavailable", error.reason)),
          Effect.mapError(() => new MediaUnavailable()),
          Effect.catchDefect(
            Effect.fnUntraced(function* () {
              yield* Effect.logError("TrendingToday unavailable: defect");
              return yield* new MediaUnavailable();
            }),
          ),
        ),
      Show: (input) => handleShow(catalog, input),
      Weather: () => readWeatherRpc(weather),
    });
  }),
);

const rpc = HttpRouter.toWebHandler(
  RpcServer.layerHttp({ group: MediaRpcs, path: MediaRpcs.path, protocol: "http" }).pipe(
    Layer.provide([mediaHandlers, RpcSerialization.layerJson]),
    Layer.provide(MediaCatalog.layer),
    Layer.provide(Weather.layer),
  ),
  { disableLogger: true, memoMap },
);
const getCors = cors({ origin: "*", allowMethods: ["GET", "OPTIONS"], credentials: false });
const rpcCors = cors({
  origin: "*",
  allowMethods: ["POST", "OPTIONS"],
  allowHeaders: ["content-type"],
  credentials: false,
});

export const mediaApp = new Hono()
  .basePath("/media")
  .use(async (context, next) => {
    await next();
    context.header("cache-control", "no-store");
    context.header("x-content-type-options", "nosniff");
  })
  .use((context, next) => (context.req.path === MediaRpcs.path ? rpcCors : getCors)(context, next))
  .use(logger((message) => console.log(message.replace(/[?#]\S*/g, ""))))
  .onError((_error, context) => context.json({ error: "Movie data is unavailable" }, 503))
  .post(
    "/rpc",
    bodyLimit({
      maxSize: MediaRpcs.maxBodySize,
      onError: (context) => context.json({ error: "RPC body is too large" }, 413),
    }),
    (context) => admitRpc(context.req.raw, rpc.handler),
  )
  .get("/weather", async (context) => {
    try {
      return context.json(
        await weatherRuntime.runPromise(
          Effect.gen(function* () {
            const weather = yield* Weather;
            return yield* weather.read;
          }),
        ),
      );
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
        await MediaCatalog.legacy.discovery({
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
        await MediaCatalog.legacy.catalog({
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
        await MediaCatalog.legacy.show({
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
        await MediaCatalog.legacy.film({
          ...context.req.valid("param"),
          ...context.req.valid("query"),
          signal: context.req.raw.signal,
        }),
      ),
  );

export type MediaAppType = typeof mediaApp;

if (import.meta.main) {
  await weatherRuntime.context();
  const server = Bun.serve({
    hostname: Env.MEDIA_HOST,
    port: Env.MEDIA_PORT,
    idleTimeout: 10,
    fetch: mediaApp.fetch,
  });
  console.log(`Movie API: ${server.url.href}`);
}

import { BunHttpServer, BunRuntime } from "@effect/platform-bun";
import { Config, Effect, Layer, Schema, SchemaTransformation } from "effect";
import { HttpRouter, HttpServerRequest, HttpServerResponse } from "effect/http";
import { RpcSerialization, RpcServer } from "effect/rpc";
import { MediaNotFound, MediaRpcs, MediaUnavailable } from "@homescreen/contracts/media/main";
import { MediaCatalog } from "./modules/media-catalog/main";
import { Weather } from "./modules/weather/main";
import { admitRpc } from "./rpc-http";
import { discoveryHandler } from "./discovery-rails-rpc";
import { handleShow } from "./show-rpc";
import { readWeatherRpc } from "./weather-rpc";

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

const rpcRoute = HttpRouter.use(
  Effect.fnUntraced(function* (router) {
    const handle = yield* RpcServer.toHttpEffect(MediaRpcs);
    yield* router.add("POST", MediaRpcs.path, admitRpc(handle));
  }),
);

const responsePolicy = HttpRouter.middleware(
  (respond) =>
    Effect.gen(function* () {
      const request = yield* HttpServerRequest.HttpServerRequest;
      const response = yield* respond;
      const path = request.url.split(/[?#]/, 1)[0];
      yield* Effect.logInfo(`${request.method} ${path} ${response.status}`);
      return HttpServerResponse.setHeaders(response, {
        "cache-control": "no-store",
        "x-content-type-options": "nosniff",
      });
    }),
  { global: true },
);

export const MediaRoutes = rpcRoute.pipe(
  Layer.provide([mediaHandlers, RpcSerialization.layerJson]),
  Layer.provide([MediaCatalog.layer, Weather.layer]),
  Layer.provide(
    HttpRouter.cors({ allowedMethods: ["POST", "OPTIONS"], allowedHeaders: ["content-type"] }),
  ),
  Layer.provide(responsePolicy),
);

const Main = HttpRouter.serve(MediaRoutes, { disableLogger: true }).pipe(
  Layer.provide(
    BunHttpServer.layerConfig({
      hostname: Config.String("MEDIA_HOST").pipe(
        Config.withDefault(""),
        Config.map((host) => host || "127.0.0.1"),
      ),
      port: Config.schema(
        Schema.Union([
          Schema.Literal("").pipe(
            Schema.decodeTo(
              Schema.Finite,
              SchemaTransformation.transform({ decode: () => 3002, encode: () => "" }),
            ),
          ),
          Schema.Int.check(Schema.isBetween({ minimum: 1, maximum: 65535 })),
        ]),
        "MEDIA_PORT",
      ).pipe(Config.withDefault(3002)),
      idleTimeout: Config.succeed(10),
    }),
  ),
);

if (import.meta.main) BunRuntime.runMain(Layer.launch(Main));

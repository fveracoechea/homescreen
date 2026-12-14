import { BunHttpServer, BunRuntime } from "@effect/platform-bun";
import { Config, Effect, Layer, Schema, SchemaTransformation } from "effect";
import { HttpRouter, HttpServerRequest, HttpServerResponse } from "effect/http";
import { RpcSerialization, RpcServer } from "effect/rpc";
import { MediaRpcs, WeatherUnavailable } from "@homescreen/contracts/media/main";
import { MediaCatalog } from "./modules/media-catalog/main";
import { Weather } from "./modules/weather/main";
import { admitRpc } from "./rpc-http";
import { redactDetail, redactMedia, redactRpc } from "./rpc-errors";

const mediaHandlers = MediaRpcs.toLayer(
  Effect.gen(function* () {
    const catalog = yield* MediaCatalog;
    const weather = yield* Weather;
    return MediaRpcs.of({
      Discovery: (input) => redactMedia(catalog.discovery(input), "Discovery"),
      Film: (input) => redactDetail(catalog.film(input), "Film", input.id),
      Catalog: (input) => redactMedia(catalog.catalog(input), "Catalog"),
      TrendingToday: () => redactMedia(catalog.trendingToday, "TrendingToday"),
      Show: (input) => redactDetail(catalog.show(input), "Show", input.id),
      Weather: () => redactRpc(weather.read, "Weather", () => new WeatherUnavailable()),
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

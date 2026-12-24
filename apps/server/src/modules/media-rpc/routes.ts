import { MediaRpcs, WeatherUnavailable } from "@homescreen/contracts/media/main";
import { Effect, Layer } from "effect";
import { HttpRouter, HttpServerRequest, HttpServerResponse } from "effect/http";
import { RpcSerialization, RpcServer } from "effect/rpc";
import { MediaCatalog } from "../media-catalog/main";
import { Weather } from "../weather/main";
import { admit } from "./admit";
import { redactDetail, redactMedia, redactRpc } from "./redact";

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
    yield* router.add("POST", MediaRpcs.path, admit(handle));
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

export const layer = rpcRoute.pipe(
  Layer.provide([mediaHandlers, RpcSerialization.layerJson]),
  Layer.provide(
    HttpRouter.cors({ allowedMethods: ["POST", "OPTIONS"], allowedHeaders: ["content-type"] }),
  ),
  Layer.provide(responsePolicy),
  Layer.provide([MediaCatalog.layer, Weather.layer]),
);

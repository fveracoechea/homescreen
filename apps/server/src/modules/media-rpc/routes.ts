import { MediaRpcs } from "@homescreen/contracts/media/main";
import { Effect, Layer } from "effect";
import { HttpRouter, HttpServerRequest, HttpServerResponse } from "effect/http";
import { RpcSerialization, RpcServer } from "effect/rpc";
import { MediaCatalog } from "../media-catalog/main";
import { Weather } from "../weather/main";
import { admit } from "./admit";
import { withRecoveryHeader } from "./recovery";
import { redactDetail, redactMedia, redactWeather } from "./redact";

const mediaHandlers = MediaRpcs.toLayer(
  Effect.gen(function* () {
    const catalog = yield* MediaCatalog;
    const weather = yield* Weather;
    return MediaRpcs.of({
      Explore: (input) => redactMedia({ read: catalog.explore(input), procedure: "Explore" }),
      Discovery: (input) => redactMedia({ read: catalog.discovery(input), procedure: "Discovery" }),
      Film: (input) => redactDetail({ read: catalog.film(input), procedure: "Film", id: input.id }),
      Catalog: (input) => redactMedia({ read: catalog.catalog(input), procedure: "Catalog" }),
      TrendingToday: () => redactMedia({ read: catalog.trendingToday, procedure: "TrendingToday" }),
      Show: (input) => redactDetail({ read: catalog.show(input), procedure: "Show", id: input.id }),
      Weather: () => redactWeather(weather.read),
    });
  }),
);

const rpcRoute = HttpRouter.use(
  Effect.fnUntraced(function* (router) {
    const handle = yield* RpcServer.toHttpEffect(MediaRpcs);
    yield* router.add("POST", MediaRpcs.path, admit(withRecoveryHeader(handle)));
  }),
);

const responsePolicy = HttpRouter.middleware(
  (respond) =>
    Effect.gen(function* () {
      const request = yield* HttpServerRequest.HttpServerRequest;
      const response = yield* respond;
      const path = request.url.split(/[?#]/, 1)[0];
      if (path !== MediaRpcs.path) return response;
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
    HttpRouter.cors({
      allowedMethods: ["POST", "OPTIONS"],
      allowedHeaders: ["content-type"],
      exposedHeaders: [MediaRpcs.recoveryHeader],
    }),
  ),
  Layer.provide(responsePolicy),
  Layer.provide([MediaCatalog.layer, Weather.layer]),
);

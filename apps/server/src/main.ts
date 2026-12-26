import { BunHttpServer, BunRuntime } from "@effect/platform-bun";
import { Config, Layer, Schema, SchemaTransformation } from "effect";
import { HttpRouter } from "effect/http";
import { MediaRpc } from "./modules/media-rpc/main";
import { Wallpapers } from "./modules/wallpapers/main";

const Main = HttpRouter.serve(Layer.merge(MediaRpc.layer, Wallpapers.layer), {
  disableLogger: true,
}).pipe(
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
      idleTimeout: Config.succeed(50),
    }),
  ),
);

if (import.meta.main) BunRuntime.runMain(Layer.launch(Main));

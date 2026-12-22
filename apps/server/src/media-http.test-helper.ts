import { afterAll } from "bun:test";
import { BunHttpServer } from "@effect/platform-bun";
import { Context, Layer, Logger, ManagedRuntime, Schema } from "effect";
import { HttpRouter, HttpServer } from "effect/http";
import { MediaRoutes } from "./main";

export function mediaHttp(logger: Logger.Logger<unknown, unknown> = Logger.defaultLogger) {
  const send = globalThis.fetch;
  const runtime = ManagedRuntime.make(
    HttpRouter.serve(MediaRoutes, { disableLogger: true, disableListenLog: true }).pipe(
      Layer.provideMerge(BunHttpServer.layerTest),
      Layer.provide(Logger.layer([logger])),
    ),
  );
  afterAll(() => runtime.dispose());
  return async (path: string, init?: RequestInit) => {
    const { address } = Context.get(await runtime.context(), HttpServer.HttpServer);
    if (address._tag !== "InetAddressV4") throw new Error("Expected an IPv4 test listener");
    // @effect-diagnostics-next-line globalFetch:off
    return send(new URL(path, `http://127.0.0.1:${address.port}`), init);
  };
}

const readExit = Schema.decodeUnknownSync(
  Schema.Tuple([
    Schema.TaggedStruct("Exit", {
      requestId: Schema.Literal(0),
      exit: Schema.TaggedStruct("Success", { value: Schema.Unknown }),
    }),
  ]),
);

export async function readRpcSuccess(response: Response) {
  return readExit(await response.json())[0].exit.value;
}

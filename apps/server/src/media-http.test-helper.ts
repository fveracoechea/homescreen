import { afterAll } from "bun:test";
import { BunHttpServer } from "@effect/platform-bun";
import {
  ConfigProvider,
  Context,
  Layer,
  Logger,
  ManagedRuntime,
  Metric,
  Schema,
  Tracer,
} from "effect";
import { HttpRouter, HttpServer } from "effect/http";
import { MediaRpc } from "./modules/media-rpc/main";

interface MediaHttpOptions {
  token?: string;
  zip?: string;
  logger?: Logger.Logger<unknown, unknown>;
  metrics?: Metric.MetricRegistry;
  tmdbMetricsLogIntervalMs?: number;
  openMeteoMetricsLogIntervalMs?: number;
  tracer?: Tracer.Tracer;
}

const send = globalThis.fetch;

export function sendHttp(input: string | URL | Request, init?: RequestInit) {
  return send(input, init);
}

export function mediaHttp(options?: MediaHttpOptions) {
  const {
    token = "synthetic-test-token",
    zip,
    logger = Logger.defaultLogger,
    metrics = new Map(),
    tmdbMetricsLogIntervalMs,
    openMeteoMetricsLogIntervalMs,
    tracer = Tracer.nativeTracer,
  } = options ?? {};
  const runtime = ManagedRuntime.make(
    HttpRouter.serve(MediaRpc.layer, { disableLogger: true, disableListenLog: true }).pipe(
      Layer.provideMerge(BunHttpServer.layerTest),
      Layer.provide([
        Logger.layer([logger]),
        Layer.succeed(Metric.MetricRegistry, metrics),
        Layer.succeed(Tracer.Tracer, tracer),
        ConfigProvider.layer(
          ConfigProvider.fromUnknown({
            TMDB_API_ACCESS_TOKEN: token,
            ...(zip === undefined ? {} : { ZIP_CODE: zip }),
            ...(tmdbMetricsLogIntervalMs === undefined
              ? {}
              : { TMDB_METRICS_LOG_INTERVAL_MS: tmdbMetricsLogIntervalMs }),
            ...(openMeteoMetricsLogIntervalMs === undefined
              ? {}
              : { OPEN_METEO_METRICS_LOG_INTERVAL_MS: openMeteoMetricsLogIntervalMs }),
          }),
        ),
      ]),
    ),
  );
  afterAll(() => runtime.dispose());
  return async (path: string, init?: RequestInit) => {
    const { address } = Context.get(await runtime.context(), HttpServer.HttpServer);
    if (address._tag !== "InetAddressV4") throw new Error("Expected an IPv4 test listener");
    return sendHttp(new URL(path, `http://127.0.0.1:${address.port}`), init);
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

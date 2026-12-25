import { afterAll } from "bun:test";
import { BunHttpServer } from "@effect/platform-bun";
import {
  ConfigProvider,
  Context,
  Effect,
  Layer,
  Logger,
  ManagedRuntime,
  Metric,
  Schema,
  Tracer,
} from "effect";
import { HttpRouter, HttpServer } from "effect/http";
import { MediaRpcs } from "@homescreen/contracts/media/main";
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

interface SendHttpInput {
  url: URL;
  init?: RequestInit | undefined;
}

export function sendHttp(input: SendHttpInput) {
  return send(input.url, input.init);
}

export function mediaTestLayer(options?: MediaHttpOptions) {
  const {
    token = "synthetic-test-token",
    zip,
    logger = Logger.defaultLogger,
    metrics = new Map(),
    tmdbMetricsLogIntervalMs,
    openMeteoMetricsLogIntervalMs,
    tracer = Tracer.nativeTracer,
  } = options ?? {};
  return MediaRpc.layer.pipe(
    Layer.provideMerge([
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
  );
}

export function mediaHttp(options?: MediaHttpOptions) {
  const runtime = ManagedRuntime.make(
    HttpRouter.serve(mediaTestLayer(options), { disableLogger: true, disableListenLog: true }).pipe(
      Layer.provideMerge(BunHttpServer.layerTest),
    ),
  );
  afterAll(() => runtime.dispose());
  return async (path: string, init?: RequestInit) => {
    const { address } = Context.get(await runtime.context(), HttpServer.HttpServer);
    if (address._tag !== "InetAddressV4") throw new Error("Expected an IPv4 test listener");
    return sendHttp({ url: new URL(path, `http://127.0.0.1:${address.port}`), init });
  };
}

interface RpcRequestInput {
  tag: string;
  payload?: unknown;
  signal?: AbortSignal | undefined;
}

export function rpcRequest(input: RpcRequestInput) {
  const { tag, payload = {}, signal } = input;
  return {
    method: "POST",
    headers: { "content-type": "application/json", origin: "null" },
    body: JSON.stringify({ _tag: "Request", id: 0, tag, payload, headers: [] }),
    signal: signal ?? null,
  } satisfies RequestInit;
}

export function mediaWebHandler(options?: MediaHttpOptions) {
  const rpc = HttpRouter.toWebHandler(mediaTestLayer(options), { disableLogger: true });
  return {
    call: (input: Omit<RpcRequestInput, "signal">) =>
      Effect.flatMap(Effect.context<never>(), (context) =>
        Effect.promise((signal) =>
          rpc.handler(
            new Request(`http://localhost${MediaRpcs.path}`, rpcRequest({ ...input, signal })),
            context,
          ),
        ),
      ),
    dispose: rpc.dispose,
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

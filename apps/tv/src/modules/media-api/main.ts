import { Context, Effect, Layer } from "effect";
import { FetchHttpClient, HttpClient, HttpClientRequest } from "effect/http";
import { RpcClient, RpcGroup, RpcSerialization } from "effect/rpc";
import type { RpcClientError } from "effect/rpc/RpcClientError";
import { MediaRpcs } from "@homescreen/contracts/media/main";
import { Env } from "../../env";
import {
  canRecover,
  readForQuery,
  readRecoveryHeader,
  readWeatherForQuery,
  shouldRead,
} from "./recovery";

export type { DetailQueryError } from "./recovery";

export { InvalidMediaId } from "./errors";

export interface MediaApiShape extends RpcClient.RpcClient<
  RpcGroup.Rpcs<typeof MediaRpcs>,
  RpcClientError
> {}

export const MediaApi = { readForQuery, readWeatherForQuery, canRecover, shouldRead };

export class MediaApiService extends Context.Service<MediaApiService, MediaApiShape>()(
  "homescreen/modules/media-api/MediaApiService",
) {
  static readonly layer = Layer.effect(this, RpcClient.make(MediaRpcs)).pipe(
    Layer.provide(
      RpcClient.layerProtocolHttp({
        url: "",
        transformClient: (client) =>
          client.pipe(
            HttpClient.mapRequest((request) =>
              HttpClientRequest.setUrl(
                request,
                new URL(MediaRpcs.path, Env.apiUrl || location.origin).href,
              ),
            ),
            HttpClient.transformResponse(
              Effect.provideService(HttpClient.TracerPropagationEnabled, false),
            ),
          ),
      }),
    ),
    Layer.provide([
      Layer.effect(
        HttpClient.HttpClient,
        Effect.map(HttpClient.HttpClient, (client) =>
          client.pipe(HttpClient.tap(readRecoveryHeader), HttpClient.filterStatusOk),
        ),
      ).pipe(Layer.provide(FetchHttpClient.layer)),
      RpcSerialization.layerJson,
    ]),
  );
}

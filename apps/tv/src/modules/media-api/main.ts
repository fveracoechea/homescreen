import { Context, Effect, Layer } from "effect";
import { FetchHttpClient, HttpClient, HttpClientRequest } from "effect/http";
import { RpcClient, RpcGroup, RpcSerialization } from "effect/rpc";
import type { RpcClientError } from "effect/rpc/RpcClientError";
import { MediaRpcs } from "@homescreen/contracts/media/main";
import { Env } from "../../env";

export class MediaApi extends Context.Service<
  MediaApi,
  RpcClient.RpcClient<RpcGroup.Rpcs<typeof MediaRpcs>, RpcClientError>
>()("@homescreen/tv/media-api/main/MediaApi") {
  static readonly layer = Layer.effect(MediaApi, RpcClient.make(MediaRpcs)).pipe(
    Layer.provide(
      Layer.unwrap(
        Effect.sync(() => {
          const url = new URL(MediaRpcs.path, Env.apiUrl || location.origin).href;
          return RpcClient.layerProtocolHttp({
            url,
            transformClient: (client) =>
              client.pipe(
                // The HTTP protocol appends a slash to the base URL for its empty request path.
                HttpClient.mapRequest(HttpClientRequest.setUrl(url)),
                HttpClient.transformResponse(
                  Effect.provideService(HttpClient.TracerPropagationEnabled, false),
                ),
              ),
          });
        }),
      ),
    ),
    Layer.provide([
      Layer.effect(
        HttpClient.HttpClient,
        Effect.map(HttpClient.HttpClient, HttpClient.filterStatusOk),
      ).pipe(Layer.provide(FetchHttpClient.layer)),
      RpcSerialization.layerJson,
    ]),
  );
}

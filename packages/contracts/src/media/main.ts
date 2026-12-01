import { Rpc, RpcGroup } from "effect/rpc";
import { MediaUnavailable } from "./errors";
import { DiscoveryOutput, TrendingTodayInput } from "./schemas";
import { WeatherRpc } from "./weather";

export { WeatherOutput, WeatherUnavailable } from "./weather";

export { MediaUnavailable } from "./errors";

export { DiscoveryItem, DiscoveryOutput, TrendingTodayInput } from "./schemas";

export class MediaRpcs extends RpcGroup.make(
  Rpc.make("TrendingToday", {
    payload: TrendingTodayInput,
    success: DiscoveryOutput,
    error: MediaUnavailable,
  }).annotate(Rpc.ParseOptions, { onExcessProperty: "error" }),
  WeatherRpc,
) {
  static readonly path = "/media/rpc";
  static readonly maxBodySize = 4096;
}

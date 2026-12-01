import { Rpc, RpcGroup } from "effect/rpc";
import { Schema } from "effect";
import { MediaNotFound, MediaUnavailable } from "./errors";
import { DiscoveryOutput, TrendingTodayInput } from "./schemas";
import { ShowInput, ShowOutput } from "./show";

export { MediaUnavailable } from "./errors";

export { MediaNotFound } from "./errors";

export { DiscoveryItem, DiscoveryOutput, TrendingTodayInput } from "./schemas";

export { ShowInput, ShowOutput } from "./show";

export class MediaRpcs extends RpcGroup.make(
  Rpc.make("TrendingToday", {
    payload: TrendingTodayInput,
    success: DiscoveryOutput,
    error: MediaUnavailable,
  }).annotate(Rpc.ParseOptions, { onExcessProperty: "error" }),
  Rpc.make("Show", {
    payload: ShowInput,
    success: ShowOutput,
    error: Schema.Union([MediaNotFound, MediaUnavailable]),
  }).annotate(Rpc.ParseOptions, { onExcessProperty: "error" }),
) {
  static readonly path = "/media/rpc";
  static readonly maxBodySize = 4096;
}

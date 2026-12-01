import { Rpc, RpcGroup } from "effect/rpc";
import { MediaUnavailable } from "./errors";
import {
  CatalogInput,
  CatalogOutput,
  DiscoveryInput,
  DiscoveryOutput,
  TrendingTodayInput,
} from "./schemas";

export { MediaUnavailable } from "./errors";

export { DiscoveryInput, DiscoveryItem, DiscoveryOutput, TrendingTodayInput } from "./schemas";

export { CatalogInput, CatalogOutput } from "./schemas";

export class MediaRpcs extends RpcGroup.make(
  Rpc.make("Catalog", {
    payload: CatalogInput,
    success: CatalogOutput,
    error: MediaUnavailable,
  }).annotate(Rpc.ParseOptions, { onExcessProperty: "error" }),
  Rpc.make("TrendingToday", {
    payload: TrendingTodayInput,
    success: DiscoveryOutput,
    error: MediaUnavailable,
  }).annotate(Rpc.ParseOptions, { onExcessProperty: "error" }),
  Rpc.make("Discovery", {
    payload: DiscoveryInput,
    success: DiscoveryOutput,
    error: MediaUnavailable,
  }).annotate(Rpc.ParseOptions, { onExcessProperty: "error" }),
) {
  static readonly path = "/media/rpc";
  static readonly maxBodySize = 4096;
}

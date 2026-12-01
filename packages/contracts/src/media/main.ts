import { Schema } from "effect";
import { Rpc, RpcGroup } from "effect/rpc";
import { MediaNotFound, MediaUnavailable } from "./errors";
import { FilmInput, FilmOutput } from "./film";
import { CatalogInput, CatalogOutput, DiscoveryOutput, TrendingTodayInput } from "./schemas";

export { MediaNotFound, MediaUnavailable } from "./errors";

export { FilmInput, FilmOutput } from "./film";

export { DiscoveryItem, DiscoveryOutput, TrendingTodayInput } from "./schemas";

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
  Rpc.make("Film", {
    payload: FilmInput,
    success: FilmOutput,
    error: Schema.Union([MediaNotFound, MediaUnavailable]),
  }).annotate(Rpc.ParseOptions, { onExcessProperty: "error" }),
) {
  static readonly path = "/media/rpc";
  static readonly maxBodySize = 4096;
}

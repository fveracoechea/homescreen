import { Schema } from "effect";
import { Rpc, RpcGroup } from "effect/rpc";
import { MediaNotFound, MediaUnavailable } from "./errors";
import { FilmInput, FilmOutput } from "./film";
import {
  CatalogInput,
  CatalogOutput,
  DiscoveryInput,
  DiscoveryOutput,
  ExploreInput,
  ExploreOutput,
  TrendingTodayInput,
} from "./schemas";
import { ShowInput, ShowOutput } from "./show";
import { WeatherRpc } from "./weather";

export { MediaNotFound, MediaUnavailable } from "./errors";

export { FilmInput, FilmOutput } from "./film";

export { DiscoveryInput, DiscoveryItem, DiscoveryOutput, TrendingTodayInput } from "./schemas";

export { CatalogInput, CatalogOutput, MediaIdText } from "./schemas";

export { ExploreInput, ExploreOutput, explorePages, explorePageSize, genres } from "./schemas";

export type ExploreFilters = Omit<typeof ExploreInput.Type, "page">;

export { ShowInput, ShowOutput } from "./show";

export { WeatherOutput, WeatherUnavailable } from "./weather";

export const MediaRecoveryRetry = "retry";

export class MediaRpcs extends RpcGroup.make(
  Rpc.make("Explore", {
    payload: ExploreInput,
    success: ExploreOutput,
    error: MediaUnavailable,
  }).annotate(Rpc.ParseOptions, { onExcessProperty: "error" }),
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
  Rpc.make("Film", {
    payload: FilmInput,
    success: FilmOutput,
    error: Schema.Union([MediaNotFound, MediaUnavailable]),
  }).annotate(Rpc.ParseOptions, { onExcessProperty: "error" }),
  Rpc.make("Show", {
    payload: ShowInput,
    success: ShowOutput,
    error: Schema.Union([MediaNotFound, MediaUnavailable]),
  }).annotate(Rpc.ParseOptions, { onExcessProperty: "error" }),
  WeatherRpc,
) {
  static readonly path = "/media/rpc";
  static readonly maxBodySize = 4096;
  static readonly recoveryHeader = "homescreen-media-recovery";
}

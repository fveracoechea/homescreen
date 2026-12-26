import { Context, Layer, type Effect } from "effect";
import type {
  CatalogInput,
  CatalogOutput,
  DiscoveryInput,
  DiscoveryOutput,
  ExploreInput,
  ExploreOutput,
  FilmInput,
  FilmOutput,
  ShowInput,
  ShowOutput,
} from "@homescreen/contracts/media/main";
import { Tmdb } from "../tmdb/main";
import type { CatalogError, DiscoveryError, FilmError, ShowError } from "./errors";
import { make } from "./make";

export { CatalogError, DiscoveryError, FilmError, ShowError } from "./errors";

export interface MediaCatalogShape {
  explore(
    input: typeof ExploreInput.Type,
  ): Effect.Effect<typeof ExploreOutput.Type, DiscoveryError>;
  readonly trendingToday: Effect.Effect<typeof DiscoveryOutput.Type, DiscoveryError>;
  readonly discovery: (
    input: typeof DiscoveryInput.Type,
  ) => Effect.Effect<typeof DiscoveryOutput.Type, DiscoveryError>;
  readonly film: (input: typeof FilmInput.Type) => Effect.Effect<typeof FilmOutput.Type, FilmError>;
  readonly show: (input: typeof ShowInput.Type) => Effect.Effect<typeof ShowOutput.Type, ShowError>;
  readonly catalog: (
    input: typeof CatalogInput.Type,
  ) => Effect.Effect<typeof CatalogOutput.Type, CatalogError>;
}

export class MediaCatalog extends Context.Service<MediaCatalog, MediaCatalogShape>()(
  "homescreen/modules/media-catalog/MediaCatalog",
) {
  static readonly layerNoDeps = Layer.effect(this, make);
  static readonly layer = this.layerNoDeps.pipe(Layer.provide(Tmdb.layer));
}

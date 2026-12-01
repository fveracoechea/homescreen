import { Context, Effect, Layer, Schema } from "effect";
import {
  type CatalogInput,
  CatalogOutput,
  DiscoveryItem,
  DiscoveryOutput,
  type FilmInput,
  type FilmOutput,
  type ShowInput,
  type ShowOutput,
} from "@homescreen/contracts/media/main";
import { Tmdb } from "../tmdb/main";
import { cardFields, type CardInput } from "./normalize";
import { trendingCards } from "./discovery";
import { discoveryRead } from "./discovery-read";
import { CatalogError, DiscoveryError, type FilmError } from "./errors";
import { readFilm } from "./film";
import { readShow, type ShowError } from "./show-read";

export { DiscoveryError, FilmError } from "./errors";

function visibleCatalogMovies(results: ReadonlyArray<CardInput & { adult?: boolean | undefined }>) {
  return results.filter((item) => item.adult !== true).slice(0, 20);
}

export class MediaCatalog extends Context.Service<
  MediaCatalog,
  {
    readonly trendingToday: Effect.Effect<typeof DiscoveryOutput.Type, DiscoveryError>;
    readonly discovery: ReturnType<typeof discoveryRead>;
    film(input: typeof FilmInput.Type): Effect.Effect<typeof FilmOutput.Type, FilmError>;
    show(input: typeof ShowInput.Type): Effect.Effect<typeof ShowOutput.Type, ShowError>;
    catalog(
      input: typeof CatalogInput.Type,
    ): Effect.Effect<typeof CatalogOutput.Type, CatalogError>;
  }
>()("@homescreen/server/media-catalog/main/MediaCatalog") {
  static readonly layer = Layer.effect(
    MediaCatalog,
    Effect.gen(function* () {
      const tmdb = yield* Tmdb;
      const trendingToday = Effect.gen(function* () {
        const { results } = yield* tmdb.trendingToday;
        if (!results) return yield* new DiscoveryError({ reason: "missing-results" });
        const cards = yield* Schema.decodeUnknownEffect(Schema.Array(DiscoveryItem))(
          trendingCards(results),
        );
        return { source: "live" as const, items: cards.slice(0, 20) };
      }).pipe(
        Effect.withSpan("MediaCatalog.trendingToday"),
        Effect.timeout("8 seconds"),
        Effect.mapError(
          (cause) =>
            new DiscoveryError({
              reason:
                cause instanceof DiscoveryError
                  ? cause.reason
                  : cause._tag === "TmdbError"
                    ? cause.reason
                    : cause._tag === "TimeoutError"
                      ? "TimeoutError"
                      : "invalid-card",
            }),
        ),
      );
      const decodeCatalog = Schema.decodeUnknownEffect(CatalogOutput);
      const catalog = Effect.fn("MediaCatalog.catalog")(function* ({
        category = "trending",
      }: typeof CatalogInput.Type) {
        const { results } = yield* tmdb
          .catalog(category)
          .pipe(Effect.mapError(({ reason }) => new CatalogError({ reason })));
        if (!results) return yield* new CatalogError({ reason: "missing-results" });
        return yield* decodeCatalog({
          source: "live",
          items: visibleCatalogMovies(results).map(cardFields),
        }).pipe(Effect.mapError(() => new CatalogError({ reason: "invalid-card" })));
      });
      return MediaCatalog.of({
        trendingToday,
        catalog,
        discovery: discoveryRead(tmdb.discovery),
        film: readFilm(tmdb),
        show: readShow(tmdb),
      });
    }),
  ).pipe(Layer.provide(Tmdb.layer));
}

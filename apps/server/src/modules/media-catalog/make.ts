import { Effect, Schema } from "effect";
import { CatalogOutput, DiscoveryItem, type CatalogInput } from "@homescreen/contracts/media/main";
import { Tmdb } from "../tmdb/main";
import { cardFields, type CardInput } from "./normalize";
import { trendingCards } from "./discovery";
import { discoveryRead } from "./discovery-read";
import { CatalogError, DiscoveryError } from "./errors";
import { readFilm } from "./film";
import { readShow } from "./show-read";
import type { MediaCatalogShape } from "./main";

interface CatalogMovie extends CardInput {
  adult?: boolean | undefined;
}

function visibleCatalogMovies(results: readonly CatalogMovie[]) {
  return results.filter((item) => item.adult !== true).slice(0, 20);
}

export const make = Effect.gen(function* () {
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
              : cause._tag === "Tmdb.TmdbError"
                ? cause.reason
                : cause._tag === "TimeoutError"
                  ? "TimeoutError"
                  : "invalid-card",
        }),
    ),
  );
  const decodeCatalog = Schema.decodeUnknownEffect(CatalogOutput);
  const catalog = Effect.fn("MediaCatalog.catalog")(function* (input: typeof CatalogInput.Type) {
    const { category = "trending" } = input;
    const { results } = yield* tmdb
      .catalog(category)
      .pipe(Effect.mapError(({ reason }) => new CatalogError({ reason })));
    if (!results) return yield* new CatalogError({ reason: "missing-results" });
    return yield* decodeCatalog({
      source: "live",
      items: visibleCatalogMovies(results).map(cardFields),
    }).pipe(Effect.mapError(() => new CatalogError({ reason: "invalid-card" })));
  });
  return {
    trendingToday,
    catalog,
    discovery: discoveryRead(tmdb.discovery),
    film: readFilm(tmdb),
    show: readShow(tmdb),
  } satisfies MediaCatalogShape;
});

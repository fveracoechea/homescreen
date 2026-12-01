import { z } from "zod";
import { Context, Effect, Layer, Schema } from "effect";
import {
  type CatalogInput as CatalogRpcInput,
  CatalogOutput as CatalogRpcOutput,
  DiscoveryItem,
  DiscoveryOutput,
  type FilmInput as FilmRequest,
  type FilmOutput,
  type ShowInput,
  type ShowOutput,
} from "@homescreen/contracts/media/main";
import {
  CatalogOutput,
  CatalogQuery,
  FilmParams,
  FilmQuery,
  DiscoveryQuery,
  ShowParams,
  ShowQuery,
  ShowOutput as LegacyShowOutput,
} from "@homescreen/contracts/media-catalog/schemas";
import { Tmdb } from "../tmdb/main";
import { card, cardFields, detail, type CardInput } from "./normalize";
import { discovery, trendingCards } from "./discovery";
import { discoveryRead } from "./discovery-read";
import { showDetail } from "./show";
import { CatalogError, DiscoveryError, type FilmError } from "./errors";
import { readFilm } from "./film";
import { readShow, type ShowError } from "./show-read";

export { DiscoveryError, FilmError } from "./errors";

interface CatalogInput {
  category: z.input<typeof CatalogQuery>["category"];
  signal: AbortSignal;
}
interface FilmInput {
  id: string;
  region?: string;
  signal: AbortSignal;
}

const legacy = {
  async show(input: FilmInput) {
    const { id } = ShowParams.parse({ id: input.id });
    const { region } = ShowQuery.parse({ region: input.region });
    const options = {
      params: { series_id: Number(id) },
      query: { language: "en-US" },
      signal: input.signal,
    };
    const [show, credits, videos, providers, certifications] = await Promise.all([
      Tmdb.fetch("@get/3/tv/:series_id", options),
      Tmdb.fetch("@get/3/tv/:series_id/aggregate_credits", options),
      Tmdb.fetch("@get/3/tv/:series_id/videos", options),
      Tmdb.fetch("@get/3/tv/:series_id/watch/providers", {
        params: options.params,
        signal: input.signal,
      }),
      Tmdb.fetch("@get/3/tv/:series_id/content_ratings", {
        params: options.params,
        signal: input.signal,
      }).catch(() => null),
    ]);
    if (show.id !== Number(id) || show.adult === true) throw new Error("Invalid TV show");
    if (!credits.cast || !videos.results || !providers.results)
      throw new Error("Incomplete TV details");
    return LegacyShowOutput.parse(
      showDetail({ show, credits, videos, providers, certifications, region }),
    );
  },
  discovery(input: z.input<typeof DiscoveryQuery> & { signal: AbortSignal }) {
    const { signal, ...filters } = input;
    const query = DiscoveryQuery.parse(filters);
    return discovery({
      ...query,
      signal: AbortSignal.any([signal, AbortSignal.timeout(8000)]),
    });
  },
  async catalog(input: CatalogInput) {
    const { category } = CatalogQuery.parse({ category: input.category });
    const data =
      category === "trending"
        ? await Tmdb.fetch("@get/3/trending/movie/:time_window", {
            params: { time_window: "week" },
            query: { language: "en-US" },
            signal: input.signal,
          })
        : await Tmdb.fetch("@get/3/movie/popular", {
            query: { language: "en-US", page: 1 },
            signal: input.signal,
          });
    if (!data.results) throw new Error("Missing catalog results");
    return CatalogOutput.parse({
      source: "live",
      items: visibleCatalogMovies(data.results).map(card),
    });
  },
  async film(input: FilmInput) {
    const { id } = FilmParams.parse({ id: input.id });
    const { region } = FilmQuery.parse({ region: input.region });
    const options = {
      params: { movie_id: Number(id) },
      query: { language: "en-US" },
      signal: input.signal,
    };
    const [film, credits, videos, providers, releases] = await Promise.all([
      Tmdb.fetch("@get/3/movie/:movie_id", options),
      Tmdb.fetch("@get/3/movie/:movie_id/credits", options),
      Tmdb.fetch("@get/3/movie/:movie_id/videos", options),
      Tmdb.fetch("@get/3/movie/:movie_id/watch/providers", {
        params: options.params,
        signal: input.signal,
      }),
      Tmdb.fetch("@get/3/movie/:movie_id/release_dates", {
        params: options.params,
        signal: input.signal,
      }).catch(() => null),
    ]);
    if (film.id !== Number(id) || film.adult === true) throw new Error("Invalid film");
    if (!credits.cast || !credits.crew || !videos.results || !providers.results)
      throw new Error("Incomplete film details");
    return detail({ film, credits, videos, providers, releases, region });
  },
};

function visibleCatalogMovies(results: ReadonlyArray<CardInput & { adult?: boolean | undefined }>) {
  return results.filter((item) => item.adult !== true).slice(0, 20);
}

export class MediaCatalog extends Context.Service<
  MediaCatalog,
  {
    readonly trendingToday: Effect.Effect<typeof DiscoveryOutput.Type, DiscoveryError>;
    readonly discovery: ReturnType<typeof discoveryRead>;
    film(input: typeof FilmRequest.Type): Effect.Effect<typeof FilmOutput.Type, FilmError>;
    show(input: typeof ShowInput.Type): Effect.Effect<typeof ShowOutput.Type, ShowError>;
    catalog(
      input: typeof CatalogRpcInput.Type,
    ): Effect.Effect<typeof CatalogRpcOutput.Type, CatalogError>;
  }
>()("@homescreen/server/media-catalog/main/MediaCatalog") {
  static readonly legacy = legacy;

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
      const decodeCatalog = Schema.decodeUnknownEffect(CatalogRpcOutput);
      const catalog = Effect.fn("MediaCatalog.catalog")(function* ({
        category = "trending",
      }: typeof CatalogRpcInput.Type) {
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

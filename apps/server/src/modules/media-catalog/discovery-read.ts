import { Effect, Schema } from "effect";
import { DiscoveryInput, DiscoveryItem, DiscoveryOutput } from "@homescreen/contracts/media/main";
import type { Tmdb } from "../tmdb/main";
import { latestTrailer, trendingCards } from "./discovery";
import { DiscoveryError } from "./errors";
import { cardFields } from "./normalize";

const decodeCards = Schema.decodeUnknownEffect(Schema.Array(DiscoveryItem));
const decodeOutput = Schema.decodeUnknownEffect(DiscoveryOutput);

export function discoveryRead(tmdb: Tmdb["Service"]["discovery"]) {
  const readCards = Effect.fn("MediaCatalog.discovery.cards")(function* (
    input: typeof DiscoveryInput.Type,
  ) {
    const { section, category, region = "US" } = input;
    if (section === "trending") {
      const { results } = yield* tmdb.trendingWeek;
      if (!results) return yield* new DiscoveryError({ reason: "missing-results" });
      const items = yield* decodeCards(trendingCards(results));
      return items.slice(0, 20);
    }
    if (category === "tv") {
      const { results } = yield* tmdb.onTheAir;
      if (!results) return yield* new DiscoveryError({ reason: "missing-results" });
      const items = results
        .filter((item) => !item.adult)
        .map((item) => ({
          ...cardFields({ ...item, title: item.name, release_date: item.first_air_date }),
          kind: "tv",
          trailer: null,
        }));
      return (yield* decodeCards(items)).slice(0, 20);
    }
    const { results } = yield* category === "popular"
      ? tmdb.popular
      : category === "theaters"
        ? tmdb.inTheaters(region)
        : tmdb.availableMovies(region, category);
    if (!results) return yield* new DiscoveryError({ reason: "missing-results" });
    const items = results
      .filter((item) => !item.adult)
      .map((item) => ({ ...cardFields(item), kind: "movie", trailer: null }));
    return (yield* decodeCards(items)).slice(0, 20);
  });

  const addTrailer = Effect.fn("MediaCatalog.discovery.trailer")(function* (
    item: typeof DiscoveryItem.Type,
  ) {
    const { results } = yield* item.kind === "tv"
      ? tmdb.tvVideos(item.id)
      : tmdb.movieVideos(item.id);
    if (!results) return yield* new DiscoveryError({ reason: "missing-results" });
    const trailer = latestTrailer(results);
    return { ...item, trailer };
  });

  return Effect.fn("MediaCatalog.discovery")(
    function* (input: typeof DiscoveryInput.Type) {
      const items = yield* readCards(input);
      if (input.section !== "trailers") return { source: "live" as const, items };

      const withTrailers: (typeof DiscoveryItem.Type)[] = [];
      for (let start = 0; start < items.length; start += 4) {
        const batch = yield* Effect.forEach(items.slice(start, start + 4), addTrailer, {
          concurrency: 4,
        });
        withTrailers.push(...batch.filter((item) => item.trailer !== null));
      }
      return yield* decodeOutput({ source: "live", items: withTrailers });
    },
    Effect.timeout("8 seconds"),
    Effect.mapError((error) => {
      if (error._tag === "MediaCatalog.DiscoveryError") return error;
      if (error._tag === "Tmdb.TmdbError")
        return new DiscoveryError({ reason: error.reason, status: error.status });
      return new DiscoveryError({
        reason: error._tag === "TimeoutError" ? "timeout" : "invalid-card",
      });
    }),
  );
}

import { Cache, DateTime, Effect, Option, Schema } from "effect";
import {
  ExploreOutput,
  explorePageSize,
  type ExploreInput,
} from "@homescreen/contracts/media/main";
import type { Tmdb } from "../tmdb/main";
import { DiscoveryError, toDiscoveryError } from "./errors";
import { cardFields, type CardInput } from "./normalize";

type Input = typeof ExploreInput.Type;
type Page = Parameters<Tmdb["Service"]["explore"]>[0];
const decode = Schema.decodeUnknownEffect(ExploreOutput);

function exploreCardFields(input: CardInput, votes: number | undefined) {
  const { vote_average, ...item } = input;
  const card = cardFields(item);
  const rating = (votes ?? 0) > 0 ? vote_average : undefined;
  if (rating !== undefined) return { ...card, rating };
  if (card.poster !== null) return card;
}

export const exploreRead = Effect.fnUntraced(function* (tmdb: Tmdb["Service"]) {
  const pages = yield* Cache.makeWith(
    Effect.fnUntraced(function* (input: Page) {
      const { results, total_pages, total_results } = yield* tmdb.explore(input);
      if (
        !results ||
        total_pages === undefined ||
        total_results === undefined ||
        (input.query && total_pages > 500)
      )
        return yield* new DiscoveryError({ reason: "missing-results" });
      const titles = results.flatMap((item) => {
        if (item.adult || !item.id) return [];
        const title = "name" in item ? item.name : "title" in item ? item.title : undefined;
        const date =
          "first_air_date" in item
            ? item.first_air_date
            : "release_date" in item
              ? item.release_date
              : undefined;
        if (
          !date ||
          date > input.releasedThrough ||
          !Option.contains(Option.map(DateTime.make(date), DateTime.formatIsoDateUtc), date)
        )
          return [];
        const card = exploreCardFields({ ...item, title, release_date: date }, item.vote_count);
        if (!card) return [];
        return [
          {
            ...card,
            kind: input.kind,
            trailer: null,
            date,
            popularity: item.popularity ?? 0,
            genres: item.genre_ids ?? [],
          },
        ];
      });
      return { titles, count: total_pages, total: total_results };
    }),
    { capacity: 32, timeToLive: () => 0 },
  );

  return Effect.fn("MediaCatalog.explore")(
    function* (input: Input) {
      const query = input.query.trim();
      const releasedThrough = DateTime.formatIsoDateUtc(yield* DateTime.now);
      const end = input.page * explorePageSize;
      const offset = end - explorePageSize;
      const filters = query
        ? { ...input, query, genre: 0, sort: "popularity" as const }
        : { ...input, query };
      function load(page: number) {
        return Cache.get(pages, { ...filters, page, releasedThrough });
      }

      const first = yield* load(1);
      const available = first.count;
      let last = query ? available : Math.min(available, Math.ceil(end / 20));
      const rest = yield* Effect.forEach(
        Array.from({ length: last - 1 }, (_, i) => i + 2),
        load,
        { concurrency: 8 },
      );
      const titles = new Map<number | undefined, (typeof first.titles)[number]>();
      for (const page of [first, ...rest]) {
        for (const title of page.titles) titles.set(title.id, title);
      }
      if (!query) {
        while (titles.size < end && last < Math.min(available, 500)) {
          const next = yield* load(++last);
          for (const title of next.titles) titles.set(title.id, title);
        }
        return yield* decode({
          source: "live",
          total: last === available ? titles.size : first.total,
          items: Array.from(titles.values()).slice(offset, end),
        });
      }
      const matches = Array.from(titles.values())
        .filter((item) => !input.genre || item.genres.includes(input.genre))
        .sort((a, b) => {
          if (input.sort === "newest") return b.date.localeCompare(a.date);
          if (input.sort === "rating") return (b.rating ?? 0) - (a.rating ?? 0);
          return b.popularity - a.popularity;
        });
      return yield* decode({
        source: "live",
        total: matches.length,
        items: matches.slice(offset, end),
      });
    },
    Effect.timeout("45 seconds"),
    Effect.mapError(toDiscoveryError),
  );
});

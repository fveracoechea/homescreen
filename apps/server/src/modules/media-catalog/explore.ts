import { Cache, Effect, Exit, Schema } from "effect";
import { ExploreOutput, type ExploreInput } from "@homescreen/contracts/media/main";
import type { Tmdb } from "../tmdb/main";
import { DiscoveryError, toDiscoveryError } from "./errors";
import { cardFields } from "./normalize";

type Input = typeof ExploreInput.Type;
type Page = Parameters<Tmdb["Service"]["explore"]>[0];
const decode = Schema.decodeUnknownEffect(ExploreOutput);

export const exploreRead = Effect.fnUntraced(function* (tmdb: Tmdb["Service"]) {
  const pages = yield* Cache.makeWith(
    Effect.fnUntraced(function* (input: Page) {
      const { results, total_pages, total_results } = yield* tmdb.explore(input);
      if (!results || total_pages === undefined || total_results === undefined)
        return yield* new DiscoveryError({ reason: "missing-results" });
      const titles = results.flatMap((item) => {
        if (item.adult) return [];
        const title = "name" in item ? item.name : "title" in item ? item.title : undefined;
        const date =
          "first_air_date" in item
            ? item.first_air_date
            : "release_date" in item
              ? item.release_date
              : "";
        return [
          {
            ...cardFields({ ...item, title, release_date: date }),
            kind: input.kind,
            trailer: null,
            date: date ?? "",
            popularity: item.popularity ?? 0,
            genres: item.genre_ids ?? [],
          },
        ];
      });
      return { titles, count: total_pages, total: total_results };
    }),
    { capacity: 512, timeToLive: (exit) => (Exit.isSuccess(exit) ? 120000 : 0) },
  );

  return Effect.fn("MediaCatalog.explore")(
    function* (input: Input) {
      const query = input.query.trim();
      const offset = (input.page - 1) * 24;
      const filters = query
        ? { ...input, query, genre: 0, sort: "popularity" as const }
        : { ...input, query };
      function load(page: number) {
        return Cache.get(pages, { ...filters, page });
      }

      const first = yield* load(1);
      const available = Math.min(first.count, 500);
      let last = query ? available : Math.min(available, Math.ceil((offset + 24) / 20));
      const rest = yield* Effect.forEach(
        Array.from({ length: last - 1 }, (_, i) => i + 2),
        load,
        { concurrency: 4 },
      );
      const titles = new Map<number | undefined, (typeof first.titles)[number]>();
      for (const page of [first, ...rest]) {
        for (const title of page.titles) titles.set(title.id, title);
      }
      if (!query) {
        while (titles.size < offset + 24 && last < available) {
          const next = yield* load(++last);
          for (const title of next.titles) titles.set(title.id, title);
        }
        return yield* decode({
          source: "live",
          total: last === available ? titles.size : first.total,
          items: Array.from(titles.values()).slice(offset, offset + 24),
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
        items: matches.slice(offset, offset + 24),
      });
    },
    Effect.timeout("45 seconds"),
    Effect.mapError(toDiscoveryError),
  );
});

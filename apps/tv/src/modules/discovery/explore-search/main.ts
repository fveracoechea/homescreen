import type { HistoryLocation, RouterHistory } from "@tanstack/history";
import {
  ExploreInput,
  genres,
  explorePages,
  type ExploreFilters,
} from "@homescreen/contracts/media/main";
import { Effect, Schema } from "effect";

function optional<S extends Schema.Top>(schema: S) {
  return Schema.optional(schema).pipe(Schema.catchDecoding(() => Effect.succeedSome(undefined)));
}

const fields = ExploreInput.fields;
const searchSchema = Schema.Struct({
  kind: optional(fields.kind),
  query: optional(fields.query),
  sort: optional(fields.sort),
  genre: optional(
    Schema.Literals([...Object.values(genres.movie), ...Object.values(genres.tv)].map(String)),
  ),
  page: optional(Schema.Literals(explorePages.map(String))),
});

const decode = Schema.decodeUnknownSync(searchSchema);

export type ExploreIntent =
  | { type: "change-controls"; patch: Partial<ExploreFilters> }
  | { type: "append-page"; page: number };

function compatibleGenre(input: Pick<ExploreFilters, "kind" | "genre">) {
  const { kind, genre } = input;
  return Object.values(genres[kind]).includes(genre) ? genre : 0;
}

function resolve(search: typeof searchSchema.Type): ExploreFilters {
  const kind = search.kind ?? "movie";
  return {
    kind,
    query: search.query ?? "",
    sort: search.sort ?? "popularity",
    genre: compatibleGenre({ kind, genre: Number(search.genre) }),
  };
}

function page(search: typeof searchSchema.Type) {
  return Number(search.page ?? 1);
}

function serialize(filters: ExploreFilters) {
  const genre = compatibleGenre(filters);
  return {
    kind: filters.kind === "movie" ? undefined : filters.kind,
    genre: genre ? String(genre) : undefined,
    sort: filters.sort === "popularity" ? undefined : filters.sort,
    query: filters.query || undefined,
  };
}

function navigation(intent: ExploreIntent) {
  return {
    replace: true,
    resetScroll: false,
    search(previous: typeof searchSchema.Type) {
      if (intent.type === "change-controls") {
        return serialize({ ...resolve(previous), ...intent.patch });
      }
      const next = explorePages[intent.page];
      return next && page(previous) === intent.page
        ? { ...previous, page: String(next) }
        : previous;
    },
  };
}

function rememberTab(history: RouterHistory) {
  let href = "/explore";

  function remember(location: HistoryLocation) {
    if (location.pathname !== "/explore") return;
    const search = decode(Object.fromEntries(new URLSearchParams(location.search)));
    const params = new URLSearchParams();
    for (const [name, value] of Object.entries(serialize(resolve(search)))) {
      if (value !== undefined) params.set(name, value);
    }
    const query = params.toString();
    href = query ? `/explore?${query}` : "/explore";
  }

  remember(history.location);
  history.subscribe(({ location }) => remember(location));
  return {
    subscribe: history.subscribe,
    getSnapshot(this: void) {
      return href;
    },
  };
}

export const ExploreSearch = {
  schema: Schema.toStandardSchemaV1(searchSchema),
  resolve,
  page,
  navigation,
  rememberTab,
};

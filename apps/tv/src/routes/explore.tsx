import {
  ExploreInput,
  genres,
  explorePages,
  explorePageSize,
  type ExploreFilters,
  type ExploreOutput,
} from "@homescreen/contracts/media/main";
import { createFileRoute } from "@tanstack/react-router";
import { useQueries, type UseQueryResult } from "@tanstack/react-query";
import { Effect, Schema } from "effect";
import { useRef } from "react";
import { Page } from "../components/layout/layout";
import { Discovery } from "../modules/discovery/main";
import { Controls } from "./-explore/controls";
import { Results } from "./-explore/results";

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

export const Route = createFileRoute("/explore")({
  validateSearch: Schema.toStandardSchemaV1(searchSchema),
  component: Explore,
});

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

function selectPage(search: typeof searchSchema.Type) {
  return Number(search.page ?? 1);
}

function combineTitles(results: readonly UseQueryResult<typeof ExploreOutput.Type>[]) {
  const pages = [];
  let total: number | undefined;
  let itemCount = 0;
  for (const [index, { data }] of results.entries()) {
    if (!data) break;
    pages.push({ number: index + 1, items: data.items, offset: itemCount });
    itemCount += data.items.length;
    total = data.total;
  }
  const next = results[pages.length];
  const retry = next?.isError && !next.isFetching ? next.refetch : undefined;
  const end = results.length * explorePageSize;
  const reserved = Math.max(0, Math.min(total ?? end, end) - pages.length * explorePageSize);
  const more = !next && results.length < explorePages.length && total !== undefined && total > end;
  return { pages, total, itemCount, more, reserved, retry };
}

function useTitles(filters: ExploreFilters, page: number) {
  return useQueries({
    queries: explorePages
      .slice(0, page)
      .map((number) => Discovery.queryOptions.explore({ ...filters, page: number })),
    combine: combineTitles,
  });
}

function Explore() {
  const filters = Route.useSearch({ select: resolve, structuralSharing: true });
  const page = Route.useSearch({ select: selectPage });
  const navigate = Route.useNavigate();
  const input = useRef<HTMLInputElement>(null);
  const { pages, itemCount, total, more, reserved, retry } = useTitles(filters, page);

  function change(patch: Partial<ExploreFilters>) {
    navigate({
      replace: true,
      resetScroll: false,
      search(previous) {
        const next = { ...resolve(previous), ...patch };
        const genre = compatibleGenre(next);
        return {
          kind: next.kind === "movie" ? undefined : next.kind,
          genre: genre ? String(genre) : undefined,
          sort: next.sort === "popularity" ? undefined : next.sort,
          query: next.query || undefined,
        };
      },
    }).catch(() => {});
  }

  function reset() {
    change({ query: "", genre: 0, sort: "popularity" });
    if (input.current) {
      input.current.value = "";
      input.current.focus();
    }
  }

  function append() {
    navigate({
      replace: true,
      resetScroll: false,
      search: (previous) => ({ ...previous, page: String(page + 1) }),
    }).catch(() => {});
  }

  return (
    <Page className="min-h-[85vh] pb-12 pt-[var(--space-section)]">
      <Controls filters={filters} input={input} change={change} reset={reset} total={total} />
      <Results
        pages={pages}
        itemCount={itemCount}
        filters={filters}
        reset={reset}
        reserved={reserved}
        retry={
          retry
            ? () => {
                retry().catch(() => {});
              }
            : undefined
        }
        append={more ? append : undefined}
      />
    </Page>
  );
}

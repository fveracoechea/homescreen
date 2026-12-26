import {
  ExploreInput,
  genres,
  explorePages,
  explorePageSize,
  type ExploreFilters,
} from "@homescreen/contracts/media/main";
import { createFileRoute } from "@tanstack/react-router";
import { useQueries } from "@tanstack/react-query";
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

function useTitles(filters: ExploreFilters, page: number) {
  const results = useQueries({
    queries: explorePages
      .slice(0, page)
      .map((number) => Discovery.queryOptions.explore({ ...filters, page: number })),
  });
  const failure = results.find((result) => result.isError);
  const missing = results.findIndex((result) => !result.data);
  const loaded = missing === -1 ? page : missing;
  const total = results[loaded - 1]?.data?.total;
  const items = results.slice(0, loaded).flatMap((result) => result.data?.items ?? []);
  const end = page * explorePageSize;
  const pending = failure ? 0 : Math.max(0, Math.min(total ?? end, end) - loaded * explorePageSize);
  const more =
    page < explorePages.length &&
    loaded === page &&
    total !== undefined &&
    total > page * explorePageSize;
  return { items, total, more, pending, failure };
}

function Explore() {
  const filters = Route.useSearch({ select: resolve, structuralSharing: true });
  const page = Route.useSearch({ select: selectPage });
  const navigate = Route.useNavigate();
  const input = useRef<HTMLInputElement>(null);
  const { items, total, more, pending, failure } = useTitles(filters, page);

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
        items={items}
        filters={filters}
        reset={reset}
        pending={pending}
        retry={
          failure
            ? () => {
                failure.refetch().catch(() => {});
              }
            : undefined
        }
        append={more ? append : undefined}
      />
    </Page>
  );
}

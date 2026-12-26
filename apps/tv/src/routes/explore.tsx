import { ExploreInput, genres } from "@homescreen/contracts/media/main";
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
const pages = [1, 2, 3] as const;
const searchSchema = Schema.Struct({
  kind: optional(fields.kind),
  query: optional(fields.query),
  sort: optional(fields.sort),
  genre: optional(
    Schema.Literals([...Object.values(genres.movie), ...Object.values(genres.tv)].map(String)),
  ),
  page: optional(Schema.Literals(["2", "3"])),
});

export const Route = createFileRoute("/explore")({
  validateSearch: Schema.toStandardSchemaV1(searchSchema),
  component: Explore,
});

type Filters = Omit<typeof ExploreInput.Type, "page">;

function compatibleGenre(input: Pick<Filters, "kind" | "genre">) {
  const { kind, genre } = input;
  return Object.values(genres[kind]).includes(genre) ? genre : 0;
}

function resolve(search: typeof searchSchema.Type): Filters {
  const kind = search.kind ?? "movie";
  return {
    kind,
    query: search.query ?? "",
    sort: search.sort ?? "popularity",
    genre: compatibleGenre({ kind, genre: Number(search.genre) }),
  };
}

function Explore() {
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const input = useRef<HTMLInputElement>(null);
  const filters = resolve(search);
  const page = Number(search.page ?? 1);
  const results = useQueries({
    queries: pages
      .slice(0, page)
      .map((number) => Discovery.queryOptions.explore({ ...filters, page: number })),
  });
  const total = results[0]?.data?.total;
  const failure = results.find((result) => result.isError);
  const loaded = results.findIndex((result) => !result.data);
  const items = results
    .slice(0, loaded === -1 ? page : loaded)
    .flatMap((result) => result.data?.items ?? []);

  function change(patch: Partial<Filters>) {
    const next = { ...filters, ...patch };
    const genre = compatibleGenre(next);
    navigate({
      replace: true,
      resetScroll: false,
      search: {
        kind: next.kind === "movie" ? undefined : next.kind,
        genre: genre ? String(genre) : undefined,
        sort: next.sort === "popularity" ? undefined : next.sort,
        query: next.query || undefined,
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
      search: { ...search, page: page === 1 ? "2" : "3" },
    }).catch(() => {});
  }

  const more = page < 3 && loaded === -1 && total !== undefined && total > page * 24;
  return (
    <Page className="min-h-[85vh] pb-12 pt-[var(--space-section)]">
      <Controls filters={filters} input={input} change={change} reset={reset} total={total} />
      <Results
        items={items}
        filters={filters}
        reset={reset}
        pending={loaded === -1 || failure ? 0 : (page - loaded) * 24}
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

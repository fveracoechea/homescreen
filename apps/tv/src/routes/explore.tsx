import {
  ExploreInput,
  genres,
  explorePages,
  type ExploreFilters,
} from "@homescreen/contracts/media/main";
import { createFileRoute } from "@tanstack/react-router";
import { Effect, Schema } from "effect";
import { Page } from "../components/layout/layout";
import { Discovery } from "../modules/discovery/main";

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

function Explore() {
  const filters = Route.useSearch({ select: resolve, structuralSharing: true });
  const page = Route.useSearch({ select: selectPage });
  const navigate = Route.useNavigate();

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

  function append() {
    navigate({
      replace: true,
      resetScroll: false,
      search: (previous) => ({ ...previous, page: String(page + 1) }),
    }).catch(() => {});
  }

  return (
    <Page className="min-h-[85vh] pb-12 pt-[var(--space-section)]">
      <Discovery.UI.ExploreControls filters={filters} change={change} />
      <Discovery.UI.ExploreResults filters={filters} page={page} onRequestPage={append} />
    </Page>
  );
}

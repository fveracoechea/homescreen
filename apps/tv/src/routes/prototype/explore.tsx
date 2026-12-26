import { createFileRoute, useRouter } from "@tanstack/react-router";
import { Effect, Schema } from "effect";
import { RotateCcw, Search } from "lucide-react";
import { useLayoutEffect, useRef } from "react";
import { Page } from "../../components/layout/layout";
import { routeHref } from "../../lib/file-history";
import { Discovery } from "../../modules/discovery/main";
import { choices, initial, results, type Filters } from "./-explore/catalog";
import { Apps, FilterBar, moveToApps } from "./-explore/controls";

function choice(values: string[]) {
  return Schema.optional(Schema.Literals(values)).pipe(
    Schema.catchDecoding(() => Effect.succeedSome(undefined)),
  );
}

export const Route = createFileRoute("/prototype/explore")({
  validateSearch: Schema.toStandardSchemaV1(
    Schema.Struct({
      query: Schema.optional(Schema.String),
      kind: choice(choices.kind),
      app: choice(choices.app),
      mode: choice(choices.mode),
      genre: choice(choices.genre),
      sort: choice(choices.sort),
    }),
  ),
  component: ExplorePrototype,
});

let lastVisit: { key: string | undefined; top: number } | undefined;

function ExplorePrototype() {
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const key = router.state.location.state.__TSR_key;
  useLayoutEffect(
    function restoreWallPosition() {
      if (lastVisit && lastVisit.key === key) window.scrollTo(0, lastVisit.top);
    },
    [key],
  );

  const filters = {
    query: search.query ?? initial.query,
    kind: search.kind ?? initial.kind,
    genre: search.genre ?? initial.genre,
    app: search.app ?? initial.app,
    mode: search.mode ?? initial.mode,
    sort: search.sort ?? initial.sort,
  };
  const items = results(filters);

  function change(patch: Partial<Filters>) {
    const next = { ...filters, ...patch };
    navigate({
      replace: true,
      resetScroll: false,
      search: {
        query: next.query || undefined,
        app: next.app === initial.app ? undefined : next.app,
        mode: next.mode === initial.mode ? undefined : next.mode,
        genre: next.genre === initial.genre ? undefined : next.genre,
        sort: next.sort === initial.sort ? undefined : next.sort,
        kind: next.kind === initial.kind ? undefined : next.kind,
      },
    }).catch(() => {});
  }

  function reset() {
    change(initial);
    input.current?.focus();
  }

  return (
    <Page className="explore">
      <div className="explore-head">
        <h1>Explore</h1>
        <label className="lookup">
          <Search aria-hidden="true" />
          <input
            ref={input}
            data-nav-id="title-search"
            data-nav-row="search"
            data-nav-vertical=""
            data-nav-fallback="content"
            type="search"
            autoComplete="off"
            aria-label="Search movies and TV shows"
            placeholder="Search movies and TV shows"
            value={filters.query}
            onChange={(event) => change({ query: event.currentTarget.value })}
            onKeyDown={(event) => {
              if (event.nativeEvent.isComposing) return;
              if (event.key === "Enter") {
                event.preventDefault();
                document.querySelector<HTMLElement>(".posters [data-nav-id]")?.focus();
              }
            }}
          />
        </label>
        <output>
          {items.length} {items.length === 1 ? "title" : "titles"}
        </output>
      </div>
      <div className="wall">
        <div className="filters">
          <button data-nav-row="filters" data-nav-id="reset" onClick={reset}>
            <RotateCcw aria-hidden="true" /> Reset all
          </button>
          <FilterBar filters={filters} change={change} />
        </div>
        <Apps filters={filters} change={change} />
        <div className="posters">
          {items.map((item, index) => {
            const movie = item.kind === "Movie";
            const destination = router.buildLocation({
              to: movie ? "/movies/$id" : "/tv/$id",
              params: { id: String(item.id) },
            });
            const id = `explore-${item.kind}-${item.id}`;
            return (
              <div key={id}>
                <Discovery.UI.PosterCard
                  item={{ ...item, kind: movie ? "movie" : "tv" }}
                  href={routeHref(destination.href)}
                  data-nav-id={id}
                  data-nav-row={`posters-${Math.floor(index / 5)}`}
                  data-nav-action={String(index % 5)}
                  onKeyDown={index % 5 === 0 ? moveToApps : undefined}
                  onClick={() => {
                    lastVisit = { key, top: window.scrollY };
                  }}
                />
              </div>
            );
          })}
          {!items.length && (
            <div className="empty">
              <h2>No matches</h2>
              <button
                data-nav-row="posters-0"
                data-nav-id="show-all"
                data-nav-action="0"
                onKeyDown={moveToApps}
                onClick={reset}
              >
                Show all titles
              </button>
            </div>
          )}
        </div>
      </div>
    </Page>
  );
}

import { createFileRoute, useRouter } from "@tanstack/react-router";
import { Effect, Schema } from "effect";
import { RotateCcw, Search } from "lucide-react";
import { useLayoutEffect, useRef } from "react";
import { Page } from "../../components/layout/layout";
import { routeHref } from "../../lib/file-history";
import { Discovery } from "../../modules/discovery/main";
import { Text } from "../../components/typography/typography";
import {
  choices,
  columns,
  genresFor,
  initial,
  maxPages,
  pageSize,
  results,
  type Filters,
} from "./-explore/catalog";
import { Genres, FilterBar } from "./-explore/controls";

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
      genre: choice(choices.genre),
      sort: choice(choices.sort),
      page: choice(["2", "3"]),
    }),
  ),
  component: ExplorePrototype,
});

let lastVisit: { key: string | undefined; top: number } | undefined;

function activeSearch(filters: Filters) {
  return {
    query: filters.query || undefined,
    genre: filters.genre === initial.genre ? undefined : filters.genre,
    sort: filters.sort === initial.sort ? undefined : filters.sort,
    kind: filters.kind === initial.kind ? undefined : filters.kind,
  };
}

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

  const kind = search.kind ?? initial.kind;
  const filters = {
    query: search.query ?? initial.query,
    kind,
    genre: search.genre && genresFor(kind).includes(search.genre) ? search.genre : initial.genre,
    sort: search.sort ?? initial.sort,
  };
  const items = results(filters);
  const page = Number(search.page ?? 1);
  const limit = page * pageSize;
  const hasMore = page < maxPages && items.length > limit;
  const changed = filters.query || filters.genre !== initial.genre || filters.sort !== initial.sort;
  const searchLabel = filters.kind === "Movie" ? "Search movies" : "Search TV shows";

  function change(patch: Partial<Filters>) {
    const next = { ...filters, ...patch };
    if (!genresFor(next.kind).includes(next.genre)) next.genre = initial.genre;
    navigate({
      replace: true,
      resetScroll: false,
      search: activeSearch(next),
    }).catch(() => {});
  }

  function loadMore() {
    navigate({
      replace: true,
      resetScroll: false,
      search: { ...activeSearch(filters), page: String(page + 1) },
    }).catch(() => {});
  }

  function observeLastRow(node: HTMLDivElement | null) {
    if (!node || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) {
        observer.disconnect();
        loadMore();
      }
    });
    observer.observe(node);
    return () => observer.disconnect();
  }

  function reset() {
    change({ ...initial, kind: filters.kind });
    input.current?.focus();
  }

  return (
    <Page className="explore">
      <div className="explore-head">
        <div className="search-field">
          <Text as="span" id="search-label" size="caption" tone="muted">
            Search
          </Text>
          <div className="search-row">
            <div className="lookup">
              <Search aria-hidden="true" />
              <input
                ref={input}
                data-nav-id="title-search"
                data-nav-row="search"
                data-nav-vertical=""
                data-nav-fallback="content"
                type="search"
                autoComplete="off"
                aria-labelledby="search-label"
                placeholder={searchLabel}
                value={filters.query}
                onChange={(event) => change({ query: event.currentTarget.value })}
                onKeyDown={(event) => {
                  if (event.nativeEvent.isComposing) return;
                  if (
                    event.key === "ArrowRight" &&
                    !event.shiftKey &&
                    !event.altKey &&
                    event.currentTarget.selectionStart === filters.query.length
                  ) {
                    event.preventDefault();
                    document
                      .querySelector<HTMLElement>(
                        '.explore-head :is([data-nav-id="reset"], [aria-selected="true"])',
                      )
                      ?.focus();
                  }
                  if (event.key === "Enter") {
                    event.preventDefault();
                    document.querySelector<HTMLElement>(".posters [data-nav-id]")?.focus();
                  }
                }}
              />
              <output>
                {items.length} {items.length === 1 ? "title" : "titles"}
              </output>
            </div>
            {changed && (
              <button data-nav-row="search" data-nav-id="reset" onClick={reset}>
                <RotateCcw aria-hidden="true" /> Reset all
              </button>
            )}
          </div>
        </div>
        <FilterBar filters={filters} change={change} />
      </div>
      <Genres filters={filters} change={change} />
      <div
        className="posters"
        id="explore-results"
        role="tabpanel"
        aria-labelledby={`kind-tab-${encodeURIComponent(filters.kind)} sort-tab-${encodeURIComponent(filters.sort)}`}
        style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}
      >
        {items.slice(0, limit).map((item, index) => {
          const movie = item.kind === "Movie";
          const destination = router.buildLocation({
            to: movie ? "/movies/$id" : "/tv/$id",
            params: { id: String(item.id) },
          });
          const id = `explore-${item.kind}-${item.id}`;
          return (
            <div key={id} ref={hasMore && index === limit - columns ? observeLastRow : undefined}>
              <Discovery.UI.PosterCard
                item={{ ...item, kind: movie ? "movie" : "tv" }}
                href={routeHref(destination.href)}
                data-nav-id={id}
                data-nav-row={`posters-${Math.floor(index / columns)}`}
                data-nav-action={String(index % columns)}
                onFocus={hasMore && index >= limit - columns ? loadMore : undefined}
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
              onClick={reset}
            >
              Show all titles
            </button>
          </div>
        )}
      </div>
    </Page>
  );
}

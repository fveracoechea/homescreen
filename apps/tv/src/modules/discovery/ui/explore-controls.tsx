import { genres, type ExploreFilters } from "@homescreen/contracts/media/main";
import { useLayoutEffect, useRef, type KeyboardEvent } from "react";
import { Search, X } from "lucide-react";
import { Button } from "../../../components/button/button";
import { Tabs } from "../../../components/tabs/tabs";
import { Text } from "../../../components/typography/typography";

const kinds = [
  { value: "movie", label: "Movies" },
  { value: "tv", label: "TV shows" },
] as const;
const sorts = [
  { value: "popularity", label: "Popularity" },
  { value: "rating", label: "Rating" },
  { value: "newest", label: "Newest" },
] as const;
interface ControlsProps {
  filters: ExploreFilters;
  change: (patch: Partial<ExploreFilters>) => void;
}

function searchKey(event: KeyboardEvent<HTMLInputElement>) {
  if (
    event.nativeEvent.isComposing ||
    event.shiftKey ||
    event.altKey ||
    event.metaKey ||
    event.ctrlKey
  )
    return;
  const field = event.currentTarget;
  if (event.key === "ArrowRight" && field.selectionStart === field.value.length) {
    event.preventDefault();
    const next =
      field.parentElement?.querySelector<HTMLButtonElement>('[data-nav-id="clear-search"]') ??
      document.querySelector<HTMLElement>("#explore-controls [aria-selected=true]");
    next?.focus();
  } else if (event.key === "Enter") {
    event.preventDefault();
    document.querySelector<HTMLElement>("#explore-results [data-nav-id]")?.focus();
  }
}

export function Controls(props: ControlsProps) {
  const { filters, change } = props;
  const { kind, query, genre, sort } = filters;
  const input = useRef<HTMLInputElement>(null);
  useLayoutEffect(
    function syncSearchInput() {
      const field = input.current;
      if (field && field.value !== query) field.value = query;
    },
    [query],
  );
  const options = Object.entries({ All: 0, ...genres[kind] }).sort(([a], [b]) =>
    a === "All" ? -1 : b === "All" ? 1 : a.localeCompare(b),
  );

  function clearSearch() {
    const field = input.current;
    if (!field) return;
    field.value = "";
    field.focus();
    change({ query: "" });
  }

  return (
    <>
      <div id="explore-controls" className="grid grid-cols-[minmax(0,1fr)_auto_auto] gap-6">
        <div className="grid min-w-0 grid-rows-[auto_1fr] gap-2">
          <Text as="span" id="search-label" size="label" tone="muted">
            Search
          </Text>
          <div
            data-focus-ring=""
            className="flex min-w-0 items-center gap-3 rounded-[var(--radius-control)] border border-[var(--color-border)] bg-[var(--color-control-track)] pl-4 pr-1.5 text-[var(--color-muted)] [--focus-offset:0px] focus-within:[outline-color:var(--color-focus)] hover:[outline-color:var(--color-focus)]"
          >
            <Search aria-hidden="true" className="shrink-0" />
            <input
              ref={input}
              type="search"
              data-nav-id="title-search"
              data-nav-row="search"
              data-nav-vertical=""
              data-nav-fallback="content"
              autoComplete="off"
              aria-labelledby="search-label"
              placeholder="Millions of movies, tv shows, and genres to explore"
              maxLength={160}
              defaultValue={query}
              onKeyDown={searchKey}
              onChange={(event) => change({ query: event.currentTarget.value })}
              className="min-w-0 flex-1 self-stretch bg-transparent text-[length:var(--type-caption)] text-[var(--color-text)] outline-none placeholder:text-[var(--color-muted)] [&::-webkit-search-cancel-button]:hidden"
            />
            {query ? (
              <Button
                size="icon"
                variant="ghost"
                aria-label="Clear search"
                data-nav-row="search"
                data-nav-id="clear-search"
                onClick={clearSearch}
              >
                <X aria-hidden="true" className="size-5" />
              </Button>
            ) : null}
          </div>
        </div>
        <div className="grid grid-rows-[auto_1fr] gap-2">
          <Text as="span" size="label" tone="muted">
            Title type
          </Text>
          <Tabs
            id="kind"
            label="Title type"
            navigationRow="search"
            panelId="explore-results"
            options={kinds}
            value={kind}
            onSelect={(value) => {
              if (value !== kind) change({ kind: value });
            }}
          />
        </div>
        <div className="grid grid-rows-[auto_1fr] gap-2">
          <Text as="span" size="label" tone="muted">
            Sort by
          </Text>
          <Tabs
            id="sort"
            label="Sort by"
            navigationRow="search"
            panelId="explore-results"
            options={sorts}
            value={sort}
            onSelect={(value) => {
              if (value !== sort) change({ sort: value });
            }}
          />
        </div>
      </div>
      <div className="mb-10 mt-6 grid min-w-0 gap-2">
        <Text as="span" id="genre-label" size="label" tone="muted">
          Genres
        </Text>
        <fieldset
          aria-labelledby="genre-label"
          className="-m-3 flex min-w-0 scroll-px-3 gap-1 overflow-x-auto p-3 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {options.map(([label, id], index) => (
            <Button
              key={id}
              size="pill"
              variant="ghost"
              className="whitespace-nowrap aria-pressed:border-[var(--color-border)] aria-pressed:bg-[var(--color-panel-hover)]"
              data-nav-row="genres"
              data-nav-id={`genre-${id}`}
              data-nav-action={genre === id ? "" : label}
              data-nav-group={
                index < options.length / 2
                  ? undefined
                  : index < options.length * 0.72
                    ? "kind"
                    : "sort"
              }
              aria-pressed={genre === id}
              onClick={() => change({ genre: genre === id ? 0 : id })}
            >
              {label}
            </Button>
          ))}
        </fieldset>
      </div>
    </>
  );
}

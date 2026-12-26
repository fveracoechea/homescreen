import { genres, type ExploreFilters } from "@homescreen/contracts/media/main";
import { useLayoutEffect, type RefObject, type KeyboardEvent } from "react";
import { RotateCcw, Search } from "lucide-react";
import { Button } from "../../components/button/button";
import { Tabs } from "../../components/tabs/tabs";
import { Text } from "../../components/typography/typography";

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
  input: RefObject<HTMLInputElement | null>;
  total: number | undefined;
  change: (patch: Partial<ExploreFilters>) => void;
  reset: () => void;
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
    document
      .querySelector<HTMLElement>("#explore-controls :is([data-nav-id=reset],[aria-selected=true])")
      ?.focus();
  } else if (event.key === "Enter") {
    event.preventDefault();
    document.querySelector<HTMLElement>("#explore-results [data-nav-id]")?.focus();
  }
}

export function Controls(props: ControlsProps) {
  const { filters, input, change, reset, total } = props;
  const { kind, query, genre, sort } = filters;
  useLayoutEffect(
    function syncSearchInput() {
      const field = input.current;
      if (field && field.value !== query) field.value = query;
    },
    [input, query],
  );
  const options = Object.entries({ All: 0, ...genres[kind] }).sort(([a], [b]) =>
    a === "All" ? -1 : b === "All" ? 1 : a.localeCompare(b),
  );
  return (
    <>
      <div id="explore-controls" className="grid grid-cols-[minmax(0,1fr)_auto_auto] gap-6">
        <div className="grid min-w-0 gap-2">
          <Text as="span" id="search-label" size="caption" tone="muted">
            Search
          </Text>
          <div className="flex gap-4">
            <div
              data-focus-ring=""
              className="flex min-w-0 flex-1 items-center gap-3 rounded-[var(--radius-control)] bg-[var(--color-control-track)] px-4 text-[var(--color-muted)] focus-within:[outline-color:var(--color-focus)] hover:[outline-color:var(--color-focus)]"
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
                placeholder={kind === "movie" ? "Search movies" : "Search TV shows"}
                maxLength={160}
                defaultValue={query}
                onKeyDown={searchKey}
                onChange={(event) => change({ query: event.currentTarget.value })}
                className="min-w-0 flex-1 bg-transparent text-[var(--color-text)] outline-none placeholder:text-[var(--color-muted)]"
              />
              <output className="whitespace-nowrap text-[length:var(--type-caption)]">
                {total !== undefined && `${total} ${total === 1 ? "title" : "titles"}`}
              </output>
            </div>
            {(query || genre !== 0 || sort !== "popularity") && (
              <Button
                size="small"
                variant="secondary"
                data-nav-row="search"
                data-nav-id="reset"
                onClick={reset}
              >
                <RotateCcw aria-hidden="true" /> Reset all
              </Button>
            )}
          </div>
        </div>
        <div className="grid gap-2">
          <Text as="span" size="caption" tone="muted">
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
        <div className="grid gap-2">
          <Text as="span" size="caption" tone="muted">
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
        <Text as="span" id="genre-label" size="caption" tone="muted">
          Genres
        </Text>
        <fieldset
          aria-labelledby="genre-label"
          className="-m-3 flex min-w-0 scroll-px-3 gap-2 overflow-x-auto p-3"
        >
          {options.map(([label, id], index) => (
            <Button
              key={id}
              size="small"
              variant={genre === id ? "primary" : "secondary"}
              className="whitespace-nowrap rounded-full px-3"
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

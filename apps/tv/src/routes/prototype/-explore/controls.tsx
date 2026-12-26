import { ArrowDownWideNarrow, Check } from "lucide-react";
import type { KeyboardEvent } from "react";
import { segmentedControl } from "../../../components/segmented-control";
import { choices, initial, type Filters } from "./catalog";

interface Controls {
  filters: Filters;
  change: (patch: Partial<Filters>) => void;
}

const segments = segmentedControl();
const fields = ["kind", "sort"] as const;

function tabLabel(value: string) {
  if (value === "Movie") return "Movies";
  if (value === "TV show") return "TV shows";
  return value;
}

export function FilterBar(props: Controls) {
  const { filters, change } = props;
  return (
    <>
      {fields.map((field) => (
        <fieldset
          key={field}
          aria-label={field === "kind" ? "Title type" : "Sort by"}
          className={segments.group({ class: "items-center" })}
        >
          {field === "sort" && <ArrowDownWideNarrow aria-hidden="true" className="mx-3 size-6" />}
          {choices[field].map((value, index) => (
            <button
              key={value}
              className={segments.item({ selected: filters[field] === value })}
              data-nav-row="filters"
              data-nav-id={`${field}-${value}`}
              data-nav-action={String(field === "sort" ? index + 2 : index)}
              onKeyDown={value === initial.kind ? moveToGenres : undefined}
              aria-pressed={filters[field] === value}
              onClick={() => change({ [field]: value })}
            >
              {tabLabel(value)}
            </button>
          ))}
        </fieldset>
      ))}
    </>
  );
}

export function Genres(props: Controls) {
  const { filters, change } = props;
  return (
    <aside aria-labelledby="genre-heading">
      {choices.genre.map((genre) => (
        <button
          key={genre}
          data-nav-id={`genre-${genre}`}
          data-nav-row="posters-0"
          aria-pressed={filters.genre === genre}
          onKeyDown={moveBetweenGenres}
          onClick={() => {
            change({ genre: filters.genre === genre ? initial.genre : genre });
            document.querySelector(".wall .filters")?.scrollIntoView({ block: "nearest" });
          }}
        >
          {genre}
          {filters.genre === genre && <Check aria-hidden="true" />}
        </button>
      ))}
    </aside>
  );
}

function directional(event: KeyboardEvent) {
  return (
    event.key.startsWith("Arrow") &&
    !event.altKey &&
    !event.ctrlKey &&
    !event.metaKey &&
    !event.shiftKey
  );
}

function moveBetweenGenres(event: KeyboardEvent<HTMLButtonElement>) {
  if (!directional(event)) return;
  event.preventDefault();
  const { currentTarget: genre, key } = event;
  if (key === "ArrowRight") {
    document.querySelector<HTMLElement>(".posters [data-nav-id]")?.focus();
  } else if (key === "ArrowUp") {
    const previous = genre.previousElementSibling ?? document.querySelector(".filters button");
    if (previous instanceof HTMLElement) previous.focus();
  } else if (key === "ArrowDown") {
    const next = genre.nextElementSibling;
    if (next instanceof HTMLElement) next.focus();
  }
}

export function moveToGenres(event: KeyboardEvent) {
  if (!directional(event) || event.key !== "ArrowLeft") return;
  event.preventDefault();
  document.querySelector<HTMLElement>('.wall aside [aria-pressed="true"]')?.focus();
}

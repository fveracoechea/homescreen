import { ArrowDownWideNarrow, Check, ChevronDown } from "lucide-react";
import { useRef, useState, type KeyboardEvent } from "react";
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
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  function close() {
    trigger.current?.focus();
    setOpen(false);
  }

  return (
    <>
      <button
        ref={trigger}
        data-nav-row="filters"
        data-nav-id="genre"
        aria-expanded={open}
        data-active={filters.genre !== initial.genre}
        onClick={() => setOpen(!open)}
      >
        {filters.genre} <ChevronDown aria-hidden="true" />
      </button>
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
              data-nav-action={String(field === "sort" ? index + 2 : Math.max(0, index - 1))}
              aria-pressed={filters[field] === value}
              onClick={() => change({ [field]: value })}
            >
              {tabLabel(value)}
            </button>
          ))}
        </fieldset>
      ))}
      {open && (
        <div
          className="options"
          onBlur={(event) => {
            if (
              !event.currentTarget.contains(event.relatedTarget) &&
              event.relatedTarget !== trigger.current
            )
              setOpen(false);
          }}
        >
          {choices.genre.map((value) => (
            <button
              key={value}
              data-nav-id={`genre-${value}`}
              data-nav-row="options"
              aria-pressed={filters.genre === value}
              onKeyDown={(event) => {
                if (event.key === "Escape" || event.key === "ArrowUp") {
                  event.preventDefault();
                  close();
                }
              }}
              ref={(node) => {
                if (node && filters.genre === value) node.focus();
              }}
              onClick={() => {
                change({ genre: value });
                close();
              }}
            >
              {value}
            </button>
          ))}
        </div>
      )}
    </>
  );
}

export function Apps(props: Controls) {
  const { filters, change } = props;
  return (
    <aside aria-label="Apps">
      {choices.app.map((app) => (
        <button
          key={app}
          data-nav-id={`app-${app}`}
          data-nav-row="posters-0"
          aria-pressed={filters.app === app}
          onKeyDown={moveBetweenApps}
          onClick={() => {
            change({ app: filters.app === app ? initial.app : app });
            window.scrollTo(0, 0);
          }}
        >
          {app}
          {filters.app === app && <Check aria-hidden="true" />}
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

function moveBetweenApps(event: KeyboardEvent<HTMLButtonElement>) {
  if (!directional(event)) return;
  event.preventDefault();
  const { currentTarget: app, key } = event;
  if (key === "ArrowRight") {
    document.querySelector<HTMLElement>(".posters [data-nav-id]")?.focus();
  } else if (key === "ArrowUp") {
    const previous = app.previousElementSibling ?? document.querySelector(".filters button");
    if (previous instanceof HTMLElement) previous.focus();
  } else if (key === "ArrowDown") {
    const next = app.nextElementSibling;
    if (next instanceof HTMLElement) next.focus();
  }
}

export function moveToApps(event: KeyboardEvent) {
  if (!directional(event) || event.key !== "ArrowLeft") return;
  event.preventDefault();
  document.querySelector<HTMLElement>('.wall aside [aria-pressed="true"]')?.focus();
}

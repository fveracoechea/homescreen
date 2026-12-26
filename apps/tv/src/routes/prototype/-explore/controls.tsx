import { Check, ChevronDown } from "lucide-react";
import { useRef, useState, type KeyboardEvent } from "react";
import { choices, initial, type Filters } from "./catalog";

interface Controls {
  filters: Filters;
  change: (patch: Partial<Filters>) => void;
}

const fields = ["kind", "genre", "mode", "sort"] as const;
type Field = (typeof fields)[number];

export function FilterBar({ filters, change }: Controls) {
  const [open, setOpen] = useState<Field>();
  const trigger = useRef<HTMLButtonElement>(null);
  function close() {
    trigger.current?.focus();
    setOpen(undefined);
  }

  return (
    <>
      {fields.map((field, index) => (
        <button
          key={field}
          data-nav-row="filters"
          data-nav-id={field}
          data-nav-action={String(index)}
          aria-expanded={open === field}
          data-active={filters[field] !== initial[field]}
          onClick={(event) => {
            trigger.current = event.currentTarget;
            setOpen(open === field ? undefined : field);
          }}
        >
          {field === "sort" && "Sort: "}
          {filters[field]} <ChevronDown aria-hidden="true" />
        </button>
      ))}
      {open && (
        <div
          className="options"
          key={open}
          onBlur={(event) => {
            if (
              !event.currentTarget.contains(event.relatedTarget) &&
              event.relatedTarget !== trigger.current
            )
              setOpen(undefined);
          }}
        >
          {choices[open].map((value) => (
            <button
              key={value}
              data-nav-id={`${open}-${value}`}
              data-nav-row="options"
              aria-pressed={filters[open] === value}
              onKeyDown={(event) => {
                if (event.key === "Escape" || event.key === "ArrowUp") {
                  event.preventDefault();
                  close();
                }
              }}
              ref={(node) => {
                if (node && filters[open] === value) node.focus();
              }}
              onClick={() => {
                change({ [open]: value });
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

export function Apps({ filters, change }: Controls) {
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

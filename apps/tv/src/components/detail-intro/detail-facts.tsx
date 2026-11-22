import type { ComponentChildren } from "preact";
import { tv } from "tailwind-variants";
import { Icon } from "../icon/icon";

const styles = tv({
  slots: {
    list: [
      "m-0 flex list-none flex-wrap items-center gap-x-3 gap-y-2 p-0",
      "text-[length:var(--type-body)] leading-[1.4]",
      "text-[var(--color-text)]",
    ],
    item: "flex min-w-0 max-w-full items-center gap-3",
    badge: [
      "shrink-0 rounded border border-current px-1.5 py-0.5",
      "font-medium text-[var(--color-text)]",
      "text-[length:var(--type-caption)] leading-[1.35]",
    ],
    runtime: "inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap",
  },
});
const classes = styles();

interface DetailFactsProps {
  label: string;
  certification: string | null;
  genres: string[];
  runtime?: number;
}

interface DetailFact {
  key: string;
  content: ComponentChildren;
}

export function DetailFacts(props: DetailFactsProps) {
  const { label, certification, genres, runtime = 0 } = props;
  const items: DetailFact[] = [];
  if (certification)
    items.push({
      key: "certification",
      content: (
        <span data-slot="certification" class={classes.badge()} aria-label="US certification">
          {certification}
        </span>
      ),
    });
  if (genres.length)
    items.push({
      key: "genres",
      content: <span data-slot="genres">{genres.join(", ")}</span>,
    });
  if (runtime > 0)
    items.push({
      key: "runtime",
      content: (
        <span data-slot="runtime" class={classes.runtime()}>
          <Icon name="clock" class="size-5" />
          {runtime >= 60 ? `${Math.floor(runtime / 60)}h ${runtime % 60}m` : `${runtime}m`}
        </span>
      ),
    });
  if (!items.length) return null;
  return (
    <ul data-slot="detail-facts" class={classes.list()} aria-label={label}>
      {items.map((item, index) => (
        <li key={item.key} data-slot="detail-fact" class={classes.item()}>
          {index > 0 && <span aria-hidden="true">·</span>}
          {item.content}
        </li>
      ))}
    </ul>
  );
}

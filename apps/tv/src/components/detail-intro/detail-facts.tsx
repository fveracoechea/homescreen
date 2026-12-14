import { tv } from "tailwind-variants";
import { Icon } from "../icon/icon";

const styles = tv({
  slots: {
    list: [
      "m-0 flex list-none flex-wrap items-center gap-6 p-0",
      "text-[length:var(--type-body)] leading-[1.4]",
      "text-[var(--color-text)]",
    ],
    group: "flex min-w-0 max-w-full flex-wrap items-center gap-2",
    badge: [
      "shrink-0 rounded border border-current px-1.5 py-0.5",
      "font-medium text-[var(--color-text)]",
      "text-[length:var(--type-caption)] leading-[1.35]",
    ],
    runtime: "inline-flex shrink-0 items-center gap-2 whitespace-nowrap",
  },
});
const classes = styles();

interface DetailFactsProps {
  label: string;
  certification: string | null;
  genres: readonly string[];
  runtime?: number;
}

export function DetailFacts(props: DetailFactsProps) {
  const { label, certification, genres, runtime = 0 } = props;
  if (!certification && !genres.length && runtime <= 0) return null;
  return (
    <ul data-slot="detail-facts" className={classes.list()} aria-label={label}>
      {(certification || genres.length > 0) && (
        <li data-slot="classification-group" className={classes.group()}>
          {certification && (
            <span
              data-slot="certification"
              className={classes.badge()}
              aria-label="US certification"
            >
              {certification}
            </span>
          )}
          {genres.length > 0 && <span data-slot="genres">{genres.join(", ")}</span>}
        </li>
      )}
      {runtime > 0 && (
        <li data-slot="runtime" className={classes.runtime()}>
          <Icon name="clock" className="size-5" />
          {runtime >= 60 ? `${Math.floor(runtime / 60)}h ${runtime % 60}m` : `${runtime}m`}
        </li>
      )}
    </ul>
  );
}

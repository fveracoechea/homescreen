import { Tabs } from "../../../components/tabs/tabs";
import { Text } from "../../../components/typography/typography";
import { choices, genresFor, initial, type Filters } from "./catalog";

interface Controls {
  filters: Filters;
  change: (patch: Partial<Filters>) => void;
}

const fields = ["kind", "sort"] as const;

function tabLabel(value: string) {
  if (value === "Movie") return "Movies";
  if (value === "TV show") return "TV shows";
  if (value === "Newest first") return "Newest";
  return value;
}

export function FilterBar(props: Controls) {
  const { filters, change } = props;
  return fields.map((field) => (
    <div key={field}>
      <Text as="span" id={`${field}-label`} size="caption" tone="muted">
        {field === "kind" ? "Title type" : "Sort by"}
      </Text>
      <Tabs
        id={field}
        label={field === "kind" ? "Title type" : "Sort by"}
        navigationRow="search"
        panelId="explore-results"
        options={choices[field].map((value) => ({ value, label: tabLabel(value) }))}
        value={filters[field]}
        onSelect={(value) => change({ [field]: value })}
      />
    </div>
  ));
}

export function Genres(props: Controls) {
  const { filters, change } = props;
  return (
    <div className="genre-field">
      <Text as="span" id="genre-label" size="caption" tone="muted">
        Genres
      </Text>
      <fieldset className="genre-row" aria-labelledby="genre-label">
        {genresFor(filters.kind).map((genre, index, genres) => (
          <button
            key={genre}
            data-nav-id={`genre-${genre}`}
            data-nav-row="genres"
            data-nav-group={
              index < genres.length / 2 ? undefined : index < genres.length * 0.72 ? "kind" : "sort"
            }
            data-nav-action={filters.genre === genre ? "" : genre}
            aria-pressed={filters.genre === genre}
            onClick={() => change({ genre: filters.genre === genre ? initial.genre : genre })}
          >
            {genre}
          </button>
        ))}
      </fieldset>
    </div>
  );
}

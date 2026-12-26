import { Search, Star, X } from "lucide-react";
import { useState, type KeyboardEvent } from "react";
import { genres, services, initial, type Filters, type Title } from "./catalog";

export interface Browse {
  filters: Filters;
  items: Title[];
  open: (item: Title) => void;
  change: (patch: Partial<Filters>) => void;
}

export function SearchBox(props: Browse) {
  const { items, filters, change, open } = props;
  const [active, setActive] = useState(-1);
  const [expanded, expand] = useState(false);
  const matches = items.slice(0, 5);
  function key(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Escape") {
      expand(false);
      return;
    }
    const item = matches[active] ?? matches[0];
    if (event.key === "Enter" && item) {
      expand(false);
      open(item);
      return;
    }
    if (!["ArrowDown", "ArrowUp"].includes(event.key) || !matches.length) return;
    event.preventDefault();
    expand(true);
    const step = event.key === "ArrowDown" ? 1 : -1;
    setActive(
      active < 0 && step < 0
        ? matches.length - 1
        : (active + step + matches.length) % matches.length,
    );
  }

  return (
    <div className="lookup">
      <Search />
      <input
        role="combobox"
        aria-label="Search movies and TV shows"
        aria-expanded={expanded}
        aria-controls="matches"
        aria-haspopup="grid"
        aria-autocomplete="list"
        autoComplete="off"
        aria-activedescendant={expanded && active >= 0 ? `match-${active}` : undefined}
        placeholder="Search movies and TV shows"
        value={filters.query}
        onFocus={() => expand(true)}
        onBlur={() => {
          expand(false);
          setActive(-1);
        }}
        onKeyDown={key}
        onChange={(event) => {
          change({ query: event.target.value });
          setActive(-1);
          expand(true);
        }}
      />
      {filters.query && (
        <button aria-label="Clear search" onClick={() => change({ query: "" })}>
          <X />
        </button>
      )}
      <div id="matches" role="grid" aria-label="Matching titles" hidden={!expanded}>
        <table>
          <tbody>
            {matches.map((item, index) => (
              <tr key={item.title} aria-selected={active === index}>
                <td id={`match-${index}`}>
                  <button
                    aria-label={item.title}
                    tabIndex={-1}
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={() => {
                      expand(false);
                      open(item);
                    }}
                  >
                    <img src={item.poster} alt="" />
                    <span>
                      {item.title}
                      <small>
                        {item.kind} · {item.date.slice(0, 4)}
                      </small>
                    </span>
                  </button>
                </td>
              </tr>
            ))}
            {!matches.length && (
              <tr>
                <td>No titles match these filters</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

const choices = {
  kind: [initial.kind, "Movie", "TV show"],
  genre: [initial.genre, ...genres],
  mode: [initial.mode, "Stream", "Rent", "Buy"],
  app: [initial.app, ...services],
  sort: ["Popularity", "Rating", "Newest first"],
};
const labels = {
  kind: "Format",
  genre: "Genre",
  mode: "Watch options",
  app: "App",
  sort: "Sort by",
};
type Field = keyof typeof choices;
interface Controls extends Pick<Browse, "filters" | "change"> {
  fields: Field[];
}
export function Controls(props: Controls) {
  const { filters, change, fields } = props;
  return (
    <div className="controls">
      {fields.map((field) => (
        <label key={field}>
          <span>{labels[field]}</span>
          <select
            aria-label={labels[field]}
            value={filters[field]}
            onChange={(event) => change({ [field]: event.target.value })}
          >
            {choices[field].map((value) => (
              <option key={value}>{value}</option>
            ))}
          </select>
        </label>
      ))}
    </div>
  );
}

interface Choices extends Pick<Browse, "filters" | "change"> {
  field: Field;
}
export function Choices(props: Choices) {
  const { field, filters, change } = props;
  return (
    <div className="choices">
      {choices[field].map((value) => (
        <button
          key={value}
          aria-pressed={filters[field] === value}
          onClick={() => change({ [field]: value })}
        >
          {value}
        </button>
      ))}
    </div>
  );
}

interface TitleProps {
  item: Title;
}

export function Score(props: TitleProps) {
  const { item } = props;
  return (
    <span className="score">
      <Star fill="currentColor" />
      {item.score.toFixed(1)}
    </span>
  );
}

export function Facts(props: TitleProps) {
  const { item } = props;
  return (
    <div className="facts">
      <Score item={item} />
      {item.date.slice(0, 4)}
      <span>{item.kind}</span>
      {item.genres.join(" / ")}
    </div>
  );
}

export function Offers(props: TitleProps) {
  const { item } = props;
  return (
    <dl>
      {Object.entries(item.offers).map(
        ([mode, names]) =>
          names.length > 0 && (
            <div key={mode}>
              <dt>{mode}</dt>
              <dd>{names.join(", ")}</dd>
            </div>
          ),
      )}
    </dl>
  );
}

interface GuideProps extends TitleProps {
  close: () => void;
}

export function WatchGuide(props: GuideProps) {
  const { item, close } = props;
  return (
    <dialog
      className="guide"
      ref={(node) => node?.showModal()}
      aria-label={item.title}
      onClose={close}
    >
      <img src={item.art} alt="" />
      <button aria-label="Close watch guide" onClick={close}>
        <X />
      </button>
      <section>
        <h2>{item.title}</h2>
        <Facts item={item} />
        <p>{item.overview}</p>
        <Offers item={item} />
        <small>US preview · Sample availability from TMDB / JustWatch</small>
      </section>
    </dialog>
  );
}

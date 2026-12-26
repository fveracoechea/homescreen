import { useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { genres, initial, type Title } from "./catalog";
import { Choices, Controls, Facts, Offers, Score, type Browse } from "./controls";

interface PosterProps {
  item: Title;
  open: Browse["open"];
  filters: Browse["filters"];
}

function availability(input: Pick<PosterProps, "item" | "filters">) {
  const { item, filters } = input;
  const { app, mode } = filters;
  for (const [access, names] of Object.entries(item.offers)) {
    if (mode !== initial.mode && mode !== access) continue;
    const name = app === initial.app ? names[0] : names.find((provider) => provider === app);
    if (name) return access === "Stream" ? name : `${access} · ${name}`;
  }
}

function Poster(props: PosterProps) {
  const { item, open } = props;
  return (
    <button className="poster" onClick={() => open(item)}>
      <img src={item.poster} alt="" />
      <strong>{item.title}</strong>
      <small>
        <Score item={item} />
        {availability(props)}
      </small>
    </button>
  );
}

export function VariantA(props: Browse) {
  const { items, open } = props;
  const [picked, pick] = useState<Title>();
  const item = items.find((title) => title === picked) ?? items[0];
  const index = item ? items.indexOf(item) : 0;
  return (
    <>
      <div className="tools">
        <Choices {...props} field="kind" />
        <Controls {...props} fields={["genre", "app", "mode", "sort"]} />
      </div>
      {item && (
        <>
          <section className="spotlight">
            <img src={item.art} alt="" />
            <h2>{item.title}</h2>
            <Facts item={item} />
            <p>{item.overview}</p>
            <div className="tools">
              <button className="primary" onClick={() => open(item)}>
                Where to watch
              </button>
              <strong>{availability({ item, filters: props.filters })}</strong>
              <div className="pager">
                <button
                  aria-label="Previous title"
                  onClick={() => pick(items[(index + items.length - 1) % items.length])}
                >
                  <ChevronLeft />
                </button>
                {index + 1} / {items.length}
                <button
                  aria-label="Next title"
                  onClick={() => pick(items[(index + 1) % items.length])}
                >
                  <ChevronRight />
                </button>
              </div>
            </div>
          </section>
          <div className="strip">
            {items.map((title) => (
              <button
                key={title.title}
                aria-pressed={item === title}
                onClick={(event) => {
                  pick(title);
                  event.currentTarget.scrollIntoView({ inline: "nearest", block: "nearest" });
                }}
              >
                <img src={title.art} alt="" />
                <strong>{title.title}</strong>
              </button>
            ))}
          </div>
        </>
      )}
    </>
  );
}

export function VariantB(props: Browse) {
  return (
    <div className="wall">
      <aside>
        <Choices {...props} field="kind" />
        <Controls {...props} fields={["genre", "app", "mode", "sort"]} />
      </aside>
      <div className="posters">
        {props.items.map((item) => (
          <Poster key={item.title} item={item} open={props.open} filters={props.filters} />
        ))}
      </div>
    </div>
  );
}

export function VariantC(props: Browse) {
  return (
    <>
      <div className="tools">
        <Choices {...props} field="mode" />
        <Controls {...props} fields={["kind", "genre", "app", "sort"]} />
      </div>
      <div className="listings">
        <table>
          <thead>
            <tr>
              <th>Title</th>
              <th>Rating</th>
              <th>Released</th>
              <th>Stream</th>
              <th>Rent</th>
              <th>Buy</th>
            </tr>
          </thead>
          <tbody>
            {props.items.map((item) => (
              <tr key={item.title}>
                <td>
                  <button aria-label={item.title} onClick={() => props.open(item)}>
                    <img src={item.poster} alt="" />
                    <span>
                      {item.title}
                      <small>
                        {item.kind} · {item.genres[0]}
                      </small>
                    </span>
                  </button>
                </td>
                <td>
                  <Score item={item} />
                </td>
                <td>{item.date.slice(0, 4)}</td>
                {Object.entries(item.offers).map(([mode, names]) => (
                  <td key={mode}>{names.join(", ") || "—"}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

export function VariantD(props: Browse) {
  const { items, filters, open } = props;
  const groups = filters.genre === initial.genre ? genres : [filters.genre];
  return (
    <>
      <Choices {...props} field="genre" />
      <Controls {...props} fields={["kind", "app", "mode", "sort"]} />
      {groups.map((genre) => {
        const shelf = items.filter((item) => item.genres.includes(genre));
        return (
          shelf.length > 0 && (
            <section className="shelf" key={genre}>
              <h2>{genre}</h2>
              <div className="strip">
                {shelf.map((item) => (
                  <Poster key={item.title} item={item} open={open} filters={filters} />
                ))}
              </div>
            </section>
          )
        );
      })}
    </>
  );
}

export function VariantE(props: Browse) {
  const { items, open } = props;
  const [picked, pick] = useState<Title>();
  const current = items.find((item) => item === picked) ?? items[0];
  return (
    <div className="tuner">
      <aside>
        <h2>Apps</h2>
        <Choices {...props} field="app" />
      </aside>
      <section>
        <Controls {...props} fields={["kind", "mode", "genre", "sort"]} />
        <div className="split">
          <div className="queue">
            {items.map((item) => (
              <button key={item.title} aria-pressed={current === item} onClick={() => pick(item)}>
                <img src={item.poster} alt="" />
                <span>
                  {item.title}
                  <small>
                    {item.kind} · {item.date.slice(0, 4)}
                  </small>
                </span>
              </button>
            ))}
          </div>
          {current && (
            <article>
              <img src={current.art} alt="" />
              <h2>{current.title}</h2>
              <Facts item={current} />
              <Offers item={current} />
              <button className="primary" onClick={() => open(current)}>
                Title details
              </button>
            </article>
          )}
        </div>
      </section>
    </div>
  );
}

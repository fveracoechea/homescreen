import type { QueryClientProviderProps } from "@tanstack/react-query";
import { cloneElement, Profiler, type ReactElement } from "react";
import { createRoot } from "react-dom/profiling";
import { prepareApp } from "../bootstrap";
import { Movie } from "../modules/movie/main";
import { TvShow } from "../modules/tv-show/main";

const probe = { commits: 0 };
Object.assign(window, { navigationProbe: probe });
const { searchParams } = new URL(location.href);
const movie = searchParams.get("observe-movie");
const show = searchParams.get("observe-tv");
const { root, app } = prepareApp();
const provider: ReactElement<QueryClientProviderProps> = app;
const observer = movie ? <Movie.UI.Film id={movie} /> : show ? <TvShow.UI.Show id={show} /> : null;
createRoot(root).render(
  <Profiler
    id="TV"
    onRender={() => {
      probe.commits++;
    }}
  >
    {observer
      ? cloneElement(
          provider,
          {},
          provider.props.children,
          <div id="detail-observer" hidden>
            {observer}
          </div>,
        )
      : app}
  </Profiler>,
);

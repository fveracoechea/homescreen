import { useLayoutEffect, useRef, useState } from "preact/hooks";
import { tv } from "tailwind-variants";
import { Button } from "../../../components/button";
import { CardButton } from "../../../components/card";
import { Icon } from "../../../components/icon";
import { Inline, Page, Rail, Stack } from "../../../components/layout";
import { Section } from "../../../components/section";
import { Text } from "../../../components/typography";
import { Launcher } from "../../launcher/main";
import snapshot from "../snapshot.json";

const styles = tv({
  slots: {
    hero: [
      "relative -mt-[var(--header-height)] min-h-[520px] overflow-hidden",
      "pt-[var(--header-height)] 2xl:min-h-[720px]",
    ],
    artwork: ["absolute inset-0 h-full w-full object-cover object-[65%_center]"],
    shade: ["absolute inset-0", "bg-[image:var(--artwork-shade)]"],
    fade: ["absolute inset-0", "bg-[image:var(--artwork-fade)]"],
    content: "relative pb-12 pt-12 2xl:pt-16",
    copy: "max-w-[43rem]",
    title: "max-w-[32rem]",
    description: "max-w-[41ch] line-clamp-3",
    shelves: "relative -mt-6 pb-10",
    movie: "w-[clamp(260px,25vw,450px)] shrink-0",
    movieImage: ["aspect-video w-full rounded-[var(--radius-card)] object-cover"],
    movieAction: "scroll-mb-28",
    movieCopy: "space-y-1 px-1 pt-4",
    details: "max-w-[44rem] border-l-2 border-[var(--color-focus)] pl-5",
    attribution: "py-10",
  },
});
const classes = styles();
const featured = snapshot.movies[0];

interface FilmSelection {
  id: number;
  expanded: boolean;
}

export function Home() {
  const explore = useRef<HTMLButtonElement>(null);
  const firstFilm = useRef<HTMLButtonElement>(null);
  const pendingFocus = useRef(false);
  const [selection, setSelection] = useState<FilmSelection>({
    id: featured?.id ?? 0,
    expanded: false,
  });
  const details = selection.expanded;
  const selected = snapshot.movies.find((movie) => movie.id === selection.id) ?? featured;
  useLayoutEffect(
    function revealCommittedFilmSelection() {
      if (!pendingFocus.current) return;
      pendingFocus.current = false;
      document.getElementById("featured-title")?.scrollIntoView({
        block: "start",
        behavior: "instant",
      });
      explore.current?.focus({ preventScroll: true });
      explore.current?.scrollIntoView({ block: "nearest", behavior: "instant" });
    },
    [selection],
  );
  if (!selected) return null;
  return (
    <>
      <section class={classes.hero()} aria-labelledby="featured-title">
        <img class={classes.artwork()} src={selected.artwork} alt="" />
        <div class={classes.shade()} />
        <div class={classes.fade()} />
        <Page class={classes.content()}>
          <Stack class={classes.copy()}>
            <Text as="p" size="caption">
              Tonight, somewhere else.
            </Text>
            <div class={classes.title()}>
              <Text as="h1" size="display" id="featured-title">
                {selected.title}
              </Text>
            </div>
            <Inline>
              <Text as="span" size="caption">
                {selected.year}
              </Text>
              <Text as="span" size="caption">
                {selected.genre}
              </Text>
              <Text as="span" size="caption">
                {selected.runtime} min
              </Text>
            </Inline>
            <div class={classes.description()}>
              <Text as="p">
                {selected.id === featured?.id
                  ? "Follow Paul Atreides into the desert. A journey of loyalty, power, and the future of Arrakis."
                  : selected.overview
                      .split(/(?<=\.)\s/)
                      .slice(0, 2)
                      .join(" ")}
              </Text>
            </div>
            <Inline>
              <Button
                ref={explore}
                data-nav-id="featured-details"
                data-nav-row="featured"
                data-nav-fallback="content"
                aria-expanded={details}
                aria-controls="film-details"
                onClick={() => setSelection({ ...selection, expanded: !details })}
              >
                <Icon name="info" /> {details ? "Less info" : "Explore film"}
              </Button>
              <Button
                variant="secondary"
                data-nav-id="browse-films"
                data-nav-row="featured"
                onClick={() => firstFilm.current?.focus()}
              >
                Browse films
              </Button>
            </Inline>
            {details && (
              <div id="film-details" class={classes.details()}>
                <Text as="p" size="caption">
                  {selected.overview}
                </Text>
                <Text as="p" size="caption" tone="muted">
                  Film information only. Playback and streaming availability are not connected.
                </Text>
              </div>
            )}
          </Stack>
        </Page>
      </section>
      <Page class={classes.shelves()}>
        <Stack space="section">
          <Launcher.UI.Apps />
          <Section
            title="Make a night of it"
            headingId="films-heading"
            actions={
              <Text as="span" size="caption" tone="muted">
                A few films worth a look
              </Text>
            }
          >
            <Rail aria-label="Films to explore">
              {snapshot.movies.map((movie) => (
                <li class={classes.movie()} key={movie.id}>
                  <CardButton
                    class={classes.movieAction()}
                    ref={movie.id === featured?.id ? firstFilm : null}
                    aria-label={`Explore ${movie.title}`}
                    data-nav-id={`film-${movie.id}`}
                    data-nav-row="films"
                    aria-pressed={selected.id === movie.id}
                    onClick={() => {
                      pendingFocus.current = true;
                      setSelection({ id: movie.id, expanded: true });
                    }}
                  >
                    <img src={movie.artwork} alt="" loading="lazy" class={classes.movieImage()} />
                    <span class="sr-only">{movie.title}</span>
                  </CardButton>
                  <div class={classes.movieCopy()}>
                    <Text as="h3" size="body">
                      {movie.title}
                    </Text>
                    <Text as="p" size="caption" tone="muted">
                      {movie.year} / {movie.genre}
                    </Text>
                  </div>
                </li>
              ))}
            </Rail>
          </Section>
          <div class={classes.attribution()}>
            <Text as="p" size="caption" tone="muted">
              Film metadata and artwork from TMDB. Snapshot {snapshot.retrieved}. This product uses
              the TMDB API but is not endorsed or certified by TMDB.
            </Text>
            <Text as="p" size="caption" tone="muted">
              An offline selection, not live recommendations. No streaming service is connected.
            </Text>
          </div>
        </Stack>
      </Page>
    </>
  );
}

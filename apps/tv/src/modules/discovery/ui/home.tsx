import { useRef } from "preact/hooks";
import { tv } from "tailwind-variants";
import { Button, ButtonLink } from "../../../components/button";
import { CardLink } from "../../../components/card";
import { Carousel, CarouselItem } from "../../../components/carousel";
import { Icon } from "../../../components/icon";
import { Inline, Page, Stack } from "../../../components/layout";
import { Section } from "../../../components/section";
import { Text } from "../../../components/typography";
import { Launcher } from "../../launcher/main";
import { Movie } from "../../movie/main";
import { routeHref } from "../../../lib/file-location";
import { Trending, TrailerCollection, PopularCollection, LiveMovies } from "./collections";
import { catalog } from "../catalog";
import { useLocation } from "preact-iso";
import { Navigation } from "../../navigation/main";
import { MediaCatalog, type LiveMovieCard } from "../../media-catalog/main";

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
    attribution: "py-10",
  },
});
const classes = styles();
const featured = Movie.offline.films[0];

export function Home() {
  return MediaCatalog.enabled() ? (
    <LiveHome />
  ) : (
    <HomeContent selected={featured} source="snapshot" />
  );
}

function LiveHome() {
  const movies = MediaCatalog.useCatalog({ category: "trending" });
  return (
    <HomeContent selected={movies.isError ? undefined : movies.data?.items[0]} source="live" />
  );
}

interface HomeContentProps {
  selected: LiveMovieCard | undefined;
  source: "live" | "snapshot";
}
function HomeContent(props: HomeContentProps) {
  const { selected, source } = props;
  const { url } = useLocation();
  const firstFilm = useRef<HTMLAnchorElement>(null);
  const live = source === "live";
  return (
    <>
      {selected && (
        <section class={classes.hero()} aria-labelledby="featured-title">
          {selected.artwork && <img class={classes.artwork()} src={selected.artwork} alt="" />}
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
                {!live && featured && (
                  <Text as="span" size="caption">
                    {featured.genre}
                  </Text>
                )}
                {!live && featured && (
                  <Text as="span" size="caption">
                    {featured.runtime} min
                  </Text>
                )}
              </Inline>
              <div class={classes.description()}>
                <Text as="p">
                  {!live && selected.id === featured?.id
                    ? "Follow Paul Atreides into the desert. A journey of loyalty, power, and the future of Arrakis."
                    : selected.overview
                        .split(/(?<=\.)\s/)
                        .slice(0, 2)
                        .join(" ")}
                </Text>
              </div>
              <Inline>
                <ButtonLink
                  href={routeHref(
                    Navigation.links.detail({ path: `/movies/${selected.id}`, returnTo: url }),
                  )}
                  data-nav-id="featured-details"
                  data-nav-row="featured"
                  data-nav-fallback="content"
                >
                  <Icon name="info" /> Explore film
                </ButtonLink>
                <Button
                  variant="secondary"
                  data-nav-id="browse-films"
                  data-nav-row="featured"
                  onClick={() => firstFilm.current?.focus()}
                >
                  Browse films
                </Button>
              </Inline>
            </Stack>
          </Page>
        </section>
      )}
      <Page class={classes.shelves()}>
        <Stack space="section">
          <Launcher.UI.Apps />
          {live && (
            <Text as="p" size="caption" tone="muted">
              Live Trending and popular movies. Movie details include live cast, trailers and
              regional watch listings. The other collections below remain offline previews.
            </Text>
          )}
          <Text as="p" size="caption" tone="muted">
            TMDB snapshot, captured {catalog.retrieved}. Availability categories use{" "}
            {catalog.country.name}.
          </Text>
          <Trending />
          {live && (
            <Section title="Popular movies" headingId="live-popular-heading">
              <LiveMovies category="popular" row="live-popular" />
            </Section>
          )}
          <TrailerCollection />
          <PopularCollection />
          <Section
            title="Make a night of it"
            headingId="films-heading"
            actions={
              <Text as="span" size="caption" tone="muted">
                A few films worth a look
              </Text>
            }
          >
            <Carousel aria-label="Films to explore">
              {Movie.offline.films.slice(0, 6).map((movie) => (
                <CarouselItem class={classes.movie()} key={movie.id}>
                  <CardLink
                    href={routeHref(
                      Navigation.links.detail({ path: `/movies/${movie.id}`, returnTo: url }),
                    )}
                    class={classes.movieAction()}
                    ref={movie.id === featured?.id ? firstFilm : null}
                    aria-label={`Explore ${movie.title}`}
                    data-nav-id={`film-${movie.id}`}
                    data-nav-row="films"
                  >
                    <img src={movie.artwork} alt="" loading="lazy" class={classes.movieImage()} />
                    <span class="sr-only">{movie.title}</span>
                  </CardLink>
                  <div class={classes.movieCopy()}>
                    <Text as="h3" size="body">
                      {movie.title}
                    </Text>
                    <Text as="p" size="caption" tone="muted">
                      {movie.year} / {movie.genre}
                    </Text>
                  </div>
                </CarouselItem>
              ))}
            </Carousel>
          </Section>
          <div class={classes.attribution()}>
            <Text as="p" size="caption" tone="muted">
              Film metadata and artwork from TMDB. Snapshot {Movie.offline.artworkRetrieved}.
            </Text>
            <Text as="p" size="caption" tone="muted">
              {live
                ? "Snapshot shelves are not live recommendations."
                : "An offline selection, not live recommendations."}{" "}
              No streaming service is connected.
            </Text>
          </div>
        </Stack>
      </Page>
    </>
  );
}

import { tv } from "tailwind-variants";
import { Button, ButtonLink } from "../../../components/button/button";
import { Icon } from "../../../components/icon/icon";
import { Inline, Page, Stack } from "../../../components/layout/layout";
import { Text } from "../../../components/typography/typography";
import { Launcher } from "../../launcher/main";
import { Movie } from "../../movie/main";
import { routeHref } from "../../../lib/file-location";
import { Trending, TrailerCollection, PopularCollection } from "./collections";
import { catalog } from "../catalog";
import { useLocation } from "preact-iso";
import { Navigation } from "../../navigation/main";
import { MediaCatalog, type LiveMovieCard } from "../../media-catalog/main";
import { Backdrop } from "../../../components/backdrop/backdrop";
import { formatDate } from "../../../lib/format";

const styles = tv({
  slots: {
    hero: "min-h-[clamp(36rem,60vh,48rem)]",
    content: "pb-20 pt-12 lg:pt-16",
    copy: "max-w-[52rem] motion-safe:animate-[content-reveal_360ms_ease-out]",
    title: "min-h-[2.1em] max-w-[48rem] text-[length:var(--type-display)]",
    captionSpace: "h-[1.35em] text-[length:var(--type-caption)]",
    description: "min-h-[4.2em] max-w-[45ch] line-clamp-3",
    shelves: "relative -mt-6 pb-10",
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
  const movies = MediaCatalog.useDiscovery({
    section: "trending",
    category: "today",
  });
  return (
    <HomeContent
      selected={
        movies.isError ? undefined : movies.data?.items.find((item) => item.kind === "movie")
      }
      source="live"
      pending={movies.isPending}
    />
  );
}

interface HomeContentProps {
  selected: LiveMovieCard | undefined;
  source: "live" | "snapshot";
  pending?: boolean;
}
function HomeContent(props: HomeContentProps) {
  const { selected, source, pending } = props;
  const { url } = useLocation();
  const live = source === "live";
  return (
    <>
      {pending && (
        <Backdrop class={classes.hero()} image={null} labelledBy="featured-loading">
          <Page class={classes.content()}>
            <Stack class={classes.copy()}>
              <div class={classes.captionSpace()} />
              <div class={classes.title()} />
              <div class={classes.captionSpace()} />
              <div class={classes.description()} />
              <div class="h-[var(--control-size)]" />
            </Stack>
          </Page>
          <output
            id="featured-loading"
            class="sr-only"
            aria-busy="true"
            aria-label="Loading featured movie"
          >
            Loading featured movie
          </output>
        </Backdrop>
      )}
      {selected && (
        <Backdrop class={classes.hero()} image={selected.artwork} labelledBy="featured-title">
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
                  onClick={() =>
                    document.querySelector<HTMLElement>('[data-nav-row="trending"]')?.focus()
                  }
                >
                  Browse films
                </Button>
              </Inline>
            </Stack>
          </Page>
        </Backdrop>
      )}
      <Page class={classes.shelves()}>
        <Stack space="section">
          <Launcher.UI.Apps />
          {!live && (
            <Text as="p" size="caption" tone="muted">
              TMDB snapshot, captured {formatDate(catalog.retrieved)}. Availability categories use{" "}
              {catalog.country.name}.
            </Text>
          )}
          <Trending />
          <TrailerCollection />
          <PopularCollection />
        </Stack>
      </Page>
    </>
  );
}

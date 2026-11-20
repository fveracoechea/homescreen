import { tv } from "tailwind-variants";
import { CardLink } from "../../../components/card";
import { Carousel, CarouselItem } from "../../../components/carousel";
import { Section } from "../../../components/section";
import { Stack } from "../../../components/layout";
import { Tabs } from "../../../components/tabs";
import { Text } from "../../../components/typography";
import { routeHref } from "../../../lib/file-location";
import { Trailers } from "../../trailers/main";
import { catalog } from "../catalog";
import { useCategory } from "../category-state";
import { useLocation } from "preact-iso";
import { Navigation } from "../../navigation/main";
import { MediaCatalog } from "../../media-catalog/main";
import { Button } from "../../../components/button";

const styles = tv({
  slots: {
    item: "w-[clamp(260px,25vw,450px)]",
    image: "aspect-video w-full rounded-[var(--radius-card)] object-cover",
    copy: "space-y-1 px-1 pt-4",
  },
});
const classes = styles();
const trailerTabs = [
  { value: "popular", label: "Popular" },
  { value: "streaming", label: "Streaming" },
  { value: "tv", label: "On TV" },
  { value: "rent", label: "For rent" },
];
const popularTabs = [
  { value: "streaming", label: "Streaming" },
  { value: "tv", label: "On TV" },
  { value: "rent", label: "For rent" },
  { value: "theaters", label: "In theaters" },
];

interface CategoryContextProps {
  category: string;
}
interface MediaRailProps extends CategoryContextProps {
  row: string;
}

function CategoryContext(props: CategoryContextProps) {
  const { category } = props;
  return (
    <Text as="p" size="caption" tone="muted">
      {category === "tv"
        ? "Shows airing in the next seven days, not local channel availability."
        : category === "popular"
          ? "Popular movies on TMDB."
          : category === "theaters"
            ? `Theatrical releases in ${catalog.country.name}, not nearby showtimes.`
            : `${category === "rent" ? "Rental" : "Subscription"} listings in ${catalog.country.name}.`}
    </Text>
  );
}

function MediaRail(props: MediaRailProps) {
  const { category, row } = props;
  const { url } = useLocation();
  return (
    <Carousel aria-label={row === "trending" ? "Trending this week" : "Popular titles"}>
      {catalog.items({ category }).map((item) => (
        <CarouselItem class={classes.item()} key={`${item.kind}-${item.id}`}>
          <CardLink
            href={routeHref(Navigation.links.detail({ path: item.path, returnTo: url }))}
            aria-label={`Explore ${item.title}`}
            data-nav-id={`${row}-${item.kind}-${item.id}`}
            data-nav-row={row}
          >
            {item.artwork && (
              <img class={classes.image()} src={item.artwork} alt="" loading="lazy" />
            )}
            <span class="sr-only">{item.title}</span>
          </CardLink>
          <div class={classes.copy()}>
            <Text as="h3" size="body">
              {item.title}
            </Text>
            <Text as="p" size="caption" tone="muted">
              {item.kind === "tv" ? "TV series" : "Movie"} / {item.year || "Date not listed"}
            </Text>
          </div>
        </CarouselItem>
      ))}
    </Carousel>
  );
}

interface LiveMoviesProps {
  category: "trending" | "popular";
  row: string;
}
export function LiveMovies(props: LiveMoviesProps) {
  const { category, row } = props;
  const { url } = useLocation();
  const result = MediaCatalog.useCatalog({ category });
  if (result.isPending) return <output>Loading live movies…</output>;
  if (result.isError)
    return (
      <div role="alert">
        Live movies are unavailable.{" "}
        <Button
          data-nav-id={`retry-${row}`}
          data-nav-row={row}
          data-nav-fallback="content"
          onClick={() => {
            result.refetch().catch(() => {});
          }}
        >
          Retry movies
        </Button>
      </div>
    );
  return (
    <Stack>
      <Text as="p" size="caption" tone="muted">
        Live movie data from TMDB.
      </Text>
      {result.data.items.length === 0 ? (
        <p>No movies found.</p>
      ) : (
        <Carousel aria-label={category === "trending" ? "Trending this week" : "Popular movies"}>
          {result.data.items.map((item) => (
            <CarouselItem class={classes.item()} key={item.id}>
              <CardLink
                href={routeHref(
                  Navigation.links.detail({ path: `/movies/${item.id}`, returnTo: url }),
                )}
                aria-label={`Explore ${item.title}`}
                data-nav-id={`${row}-movie-${item.id}`}
                data-nav-row={row}
              >
                {item.artwork && (
                  <img class={classes.image()} src={item.artwork} alt="" loading="lazy" />
                )}
                <span class="sr-only">{item.title}</span>
              </CardLink>
              <div class={classes.copy()}>
                <Text as="h3" size="body">
                  {item.title}
                </Text>
                <Text as="p" size="caption" tone="muted">
                  Movie / {item.year || "Date not listed"}
                </Text>
              </div>
            </CarouselItem>
          ))}
        </Carousel>
      )}
    </Stack>
  );
}

export function Trending() {
  return (
    <Section title="Trending this week" headingId="trending-heading">
      {MediaCatalog.enabled() ? (
        <LiveMovies category="trending" row="trending" />
      ) : (
        <MediaRail category="trending" row="trending" />
      )}
    </Section>
  );
}

export function TrailerCollection() {
  const { value: category, select: setCategory } = useCategory({
    name: "trailers",
    fallback: "popular",
    options: trailerTabs,
  });
  const items = catalog.items({ category }).filter((item) => item.trailers.length > 0);
  return (
    <Section title="Trailers" headingId="trailers-heading">
      <Stack>
        <Tabs
          id="trailers"
          label="Trailer categories"
          options={trailerTabs}
          value={category}
          onSelect={setCategory}
        />
        <div id="trailers-panel" role="tabpanel" aria-labelledby={`trailers-tab-${category}`}>
          <Stack>
            <CategoryContext category={category} />
            {items.length === 0 ? (
              <Text as="p">No official YouTube trailers in this snapshot.</Text>
            ) : (
              <Carousel aria-label="Official trailers">
                {items.map((item) => (
                  <CarouselItem class={classes.item()} key={`${item.kind}-${item.id}`}>
                    <Stack space="tight">
                      {item.artwork && (
                        <img class={classes.image()} src={item.artwork} alt="" loading="lazy" />
                      )}
                      <Text as="h3" size="body">
                        {item.title}
                      </Text>
                      <Text as="p" size="caption" tone="muted">
                        {item.kind === "tv" ? "TV series" : "Movie"} / {item.trailers[0]?.name}
                      </Text>
                      {item.trailers[0] && (
                        <Trailers.UI.VideoLink
                          video={item.trailers[0]}
                          navId={`trailer-${item.kind}-${item.id}`}
                          row="trailers"
                        />
                      )}
                    </Stack>
                  </CarouselItem>
                ))}
              </Carousel>
            )}
          </Stack>
        </div>
        <Text as="p" size="caption" tone="muted">
          YouTube links open in a new tab. Native TV app handoff is not connected.
        </Text>
      </Stack>
    </Section>
  );
}

export function PopularCollection() {
  const { value: category, select: setCategory } = useCategory({
    name: "popular",
    fallback: "streaming",
    options: popularTabs,
  });
  return (
    <Section title="What's popular" headingId="popular-heading">
      <Stack>
        <Tabs
          id="popular"
          label="Popular categories"
          options={popularTabs}
          value={category}
          onSelect={setCategory}
        />
        <div id="popular-panel" role="tabpanel" aria-labelledby={`popular-tab-${category}`}>
          <Stack>
            <CategoryContext category={category} />
            <MediaRail category={category} row="popular" />
          </Stack>
        </div>
      </Stack>
    </Section>
  );
}

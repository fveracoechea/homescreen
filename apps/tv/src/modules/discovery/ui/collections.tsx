import { tv } from "tailwind-variants";
import { CardLink } from "../../../components/card";
import { Carousel, CarouselItem, carouselImageSizes } from "../../../components/carousel";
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
import { DeferredRail, LiveRail } from "./live-rail";
import { MediaImage } from "../../../components/media-image";

const styles = tv({
  slots: {
    image: "aspect-[2/3] w-full rounded-[var(--radius-card)] object-cover",
    copy: "space-y-1 px-1 pt-4",
  },
});
const classes = styles();
const trendingTabs = [
  { value: "today", label: "Today" },
  { value: "week", label: "This week" },
];
const trailerTabs = [
  { value: "popular", label: "Popular" },
  { value: "streaming", label: "Streaming" },
  { value: "tv", label: "On TV" },
  { value: "rent", label: "For rent" },
  { value: "theaters", label: "In theaters" },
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
  if (category === "streaming") return null;
  return (
    <Text as="p" size="caption" tone="muted">
      {category === "tv"
        ? "Shows airing in the next seven days, not local channel availability."
        : category === "popular"
          ? "Popular movies on TMDB."
          : category === "theaters"
            ? `Theatrical releases in ${catalog.country.name}, not nearby showtimes.`
            : `Rental listings in ${catalog.country.name}.`}
    </Text>
  );
}

function MediaRail(props: MediaRailProps) {
  const { category, row } = props;
  const { url } = useLocation();
  return (
    <Carousel
      size="compact"
      aria-label={row === "trending" ? "Trending this week" : "Popular titles"}
    >
      {catalog.items({ category }).map((item) => (
        <CarouselItem key={`${item.kind}-${item.id}`}>
          <CardLink
            href={routeHref(Navigation.links.detail({ path: item.path, returnTo: url }))}
            aria-label={`Explore ${item.title}`}
            data-nav-id={`${row}-${item.kind}-${item.id}`}
            data-nav-row={row}
          >
            {item.poster && (
              <MediaImage
                class={classes.image()}
                src={item.poster}
                kind="poster"
                sizes={carouselImageSizes.compact}
                alt=""
                loading="lazy"
              />
            )}
            <span class="sr-only">{item.title}</span>
          </CardLink>
          <div class={classes.copy()}>
            <Text as="h3" size="cardTitle">
              {item.title}
            </Text>
            <Text as="p" size="cardSubtitle" tone="muted">
              {item.kind === "tv" ? "TV series" : "Movie"} / {item.year || "Date not listed"}
            </Text>
          </div>
        </CarouselItem>
      ))}
    </Carousel>
  );
}

export function Trending() {
  const live = MediaCatalog.enabled();
  const { value: category, select } = useCategory({
    name: "trending",
    fallback: "today",
    options: trendingTabs,
  });
  return (
    <Section
      title={live ? "Trending" : "Trending this week"}
      headingId="trending-heading"
      actions={
        live && (
          <Tabs
            id="trending"
            label="Trending period"
            options={trendingTabs}
            value={category}
            onSelect={select}
          />
        )
      }
    >
      {live ? (
        <div id="trending-panel" role="tabpanel" aria-labelledby={`trending-tab-${category}`}>
          <LiveRail section="trending" category={category} label="Trending titles" />
        </div>
      ) : (
        <MediaRail category="trending" row="trending" />
      )}
    </Section>
  );
}

export function TrailerCollection() {
  const live = MediaCatalog.enabled();
  const { value: category, select: setCategory } = useCategory({
    name: "trailers",
    fallback: "popular",
    options: trailerTabs,
  });
  const items = catalog.items({ category }).filter((item) => item.trailers.length > 0);
  return (
    <Section
      title="Latest trailers"
      headingId="trailers-heading"
      actions={
        <Tabs
          id="trailers"
          label="Trailer categories"
          options={trailerTabs}
          value={category}
          onSelect={setCategory}
        />
      }
    >
      <Stack>
        <div id="trailers-panel" role="tabpanel" aria-labelledby={`trailers-tab-${category}`}>
          <Stack>
            {live ? (
              <DeferredRail>
                <LiveRail section="trailers" category={category} label="Official trailers" />
              </DeferredRail>
            ) : items.length === 0 ? (
              <Text as="p">No official YouTube trailers in this snapshot.</Text>
            ) : (
              <Carousel key={category} aria-label="Official trailers">
                {items.map((item) => (
                  <CarouselItem key={`${item.kind}-${item.id}`}>
                    <Stack space="tight">
                      {item.trailers[0] && (
                        <Trailers.UI.VideoCard
                          title={item.title}
                          artwork={item.artwork}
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
      </Stack>
    </Section>
  );
}

export function PopularCollection() {
  const live = MediaCatalog.enabled();
  const { value: category, select: setCategory } = useCategory({
    name: "popular",
    fallback: "streaming",
    options: popularTabs,
  });
  return (
    <Section
      title="What's popular"
      headingId="popular-heading"
      actions={
        <Tabs
          id="popular"
          label="Popular categories"
          options={popularTabs}
          value={category}
          onSelect={setCategory}
        />
      }
    >
      <Stack>
        <div id="popular-panel" role="tabpanel" aria-labelledby={`popular-tab-${category}`}>
          <Stack>
            <CategoryContext category={category} />
            {live ? (
              <DeferredRail>
                <LiveRail section="popular" category={category} label="Popular titles" />
              </DeferredRail>
            ) : (
              <MediaRail key={category} category={category} row="popular" />
            )}
          </Stack>
        </div>
      </Stack>
    </Section>
  );
}

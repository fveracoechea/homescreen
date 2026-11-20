import { useLayoutEffect, useRef, useState } from "preact/hooks";
import { useLocation } from "preact-iso";
import { tv } from "tailwind-variants";
import { discoveryQuery } from "@homescreen/contracts/media-catalog/schemas";
import { Button } from "../../../components/button";
import { CardLink } from "../../../components/card";
import { Carousel, CarouselItem, carouselImageSizes } from "../../../components/carousel";
import { Text } from "../../../components/typography";
import { routeHref } from "../../../lib/file-location";
import { MediaCatalog } from "../../media-catalog/main";
import { Navigation } from "../../navigation/main";
import { Trailers } from "../../trailers/main";
import { MediaImage } from "../../../components/media-image";

const styles = tv({
  slots: {
    placeholder: "block min-h-[24rem] py-3",
    poster: [
      "flex aspect-[2/3] items-center justify-center overflow-hidden",
      "rounded-[var(--radius-card)] bg-[var(--color-panel)]",
    ],
    image: "h-full w-full object-cover",
    copy: "space-y-1 px-1 pt-4",
    card: "motion-safe:animate-[card-reveal_320ms_ease-out]",
    skeleton: "motion-safe:animate-pulse",
    skeletonArtwork: "rounded-[var(--radius-card)] bg-[var(--color-panel)]",
    skeletonTitle: "h-[1.35em] w-4/5 rounded bg-[var(--color-panel)]",
    skeletonSubtitle: [
      "h-[1.35em] w-1/2 rounded bg-[var(--color-panel)]",
      "text-[length:var(--type-card-subtitle)]",
    ],
  },
});
const classes = styles();

interface LiveRailProps {
  section: "trending" | "popular" | "trailers";
  category: string;
  label: string;
}

function RailSkeleton(props: Pick<LiveRailProps, "section" | "label">) {
  const { section, label } = props;
  const trailers = section === "trailers";
  return (
    <output class="block" aria-busy="true">
      <span class="sr-only">Loading {label.toLowerCase()}…</span>
      <Carousel size={trailers ? "wide" : "compact"} aria-hidden="true">
        {Array.from({ length: trailers ? 4 : 7 }, (_, index) => (
          <CarouselItem key={index} class={classes.skeleton()}>
            <div
              class={classes.skeletonArtwork({
                class: trailers ? "aspect-video" : "aspect-[2/3]",
              })}
            />
            <div class={classes.copy()}>
              <div class={classes.skeletonTitle()} />
              <div class={classes.skeletonSubtitle()} />
            </div>
          </CarouselItem>
        ))}
      </Carousel>
    </output>
  );
}

export function DeferredRail(props: LiveRailProps) {
  const { section, category, label } = props;
  const root = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);
  useLayoutEffect(
    function observeCollectionVisibility() {
      if (visible || !root.current) return;
      if (typeof IntersectionObserver === "undefined") {
        setVisible(true);
        return;
      }
      const observer = new IntersectionObserver((entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setVisible(true);
          observer.disconnect();
        }
      });
      observer.observe(root.current);
      return () => observer.disconnect();
    },
    [visible],
  );
  return (
    <div ref={root} onFocusCapture={() => setVisible(true)}>
      {visible ? (
        <LiveRail section={section} category={category} label={label} />
      ) : (
        <RailSkeleton section={section} label={label} />
      )}
    </div>
  );
}

export function LiveRail(props: LiveRailProps) {
  const { section, category, label } = props;
  const { url } = useLocation();
  const result = MediaCatalog.useDiscovery(discoveryQuery.parse({ section, category }));
  if (result.isPending) return <RailSkeleton section={section} label={label} />;
  if (result.isError)
    return (
      <div class={classes.placeholder()} role="alert">
        {label} are unavailable.{" "}
        <Button
          data-nav-id={`retry-${section}`}
          data-nav-row={section}
          data-nav-fallback="content"
          onClick={() => {
            result.refetch().catch(() => {});
          }}
        >
          Retry {label.toLowerCase()}
        </Button>
      </div>
    );
  if (result.data.items.length === 0)
    return (
      <output class={classes.placeholder()}>
        No {section === "trailers" ? "official YouTube trailers" : "titles"} found in this category.
      </output>
    );
  return (
    <Carousel key={category} size={section === "trailers" ? "wide" : "compact"} aria-label={label}>
      {result.data.items.map((item) => (
        <CarouselItem key={`${item.kind}-${item.id}`} class={classes.card()}>
          {section === "trailers" && item.trailer ? (
            <Trailers.UI.VideoCard
              title={item.title}
              artwork={item.artwork}
              video={item.trailer}
              navId={`trailer-${item.kind}-${item.id}`}
              row="trailers"
              source="live"
            />
          ) : (
            <>
              <CardLink
                href={
                  item.kind === "tv"
                    ? `https://www.themoviedb.org/tv/${item.id}`
                    : routeHref(
                        Navigation.links.detail({ path: `/movies/${item.id}`, returnTo: url }),
                      )
                }
                target={item.kind === "tv" ? "_blank" : undefined}
                rel={item.kind === "tv" ? "noopener noreferrer" : undefined}
                aria-label={`Explore ${item.title}${item.kind === "tv" ? " on TMDB (new tab)" : ""}`}
                data-nav-id={`${section}-${item.kind}-${item.id}`}
                data-nav-row={section}
              >
                <span class={classes.poster()}>
                  {item.poster ? (
                    <MediaImage
                      class={classes.image()}
                      src={item.poster}
                      kind="poster"
                      sizes={carouselImageSizes.compact}
                      alt=""
                      loading="lazy"
                    />
                  ) : (
                    <span>No poster</span>
                  )}
                </span>
              </CardLink>
              <div class={classes.copy()}>
                <Text as="h3" size="cardTitle">
                  {item.title}
                </Text>
                <Text as="p" size="cardSubtitle" tone="muted">
                  {item.kind === "tv" ? "TV series" : "Movie"} / {item.year || "Date not listed"}
                </Text>
              </div>
            </>
          )}
        </CarouselItem>
      ))}
    </Carousel>
  );
}

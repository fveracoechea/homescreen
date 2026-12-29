import { useLayoutEffect, useRef, useState, type ComponentProps } from "react";
import { useQuery } from "@tanstack/react-query";
import type { HistoryState } from "@tanstack/history";
import { linkOptions, useLocation, useRouter, type ParsedLocation } from "@tanstack/react-router";
import { tv } from "tailwind-variants";
import { CalendarIcon, ClapperboardIcon, StarIcon, TvIcon } from "lucide-react";
import { CardLink } from "../../../components/card/card";
import { CardCorner } from "../../../components/card/card-corner";
import {
  Carousel,
  CarouselItem,
  CarouselSkeleton,
  carouselImageSizes,
} from "../../../components/carousel/carousel";
import { Text } from "../../../components/typography/typography";
import { browserOwnsClick, routeHref } from "../../../lib/file-history";
import type { DetailPreview } from "../../../lib/detail-preview";
import { allowsNavigationMotion } from "../../../lib/navigation-motion";
import { queryOptions, type DiscoveryItem, type DiscoveryQuery } from "../query-options/main";
import { Navigation } from "../../navigation/main";
import { Trailers } from "../../trailers/main";
import { MediaImage } from "../../../components/media-image/media-image";
import { MediaApi } from "../../media-api/main";

const styles = tv({
  slots: {
    poster: [
      "relative flex aspect-[2/3] items-center justify-center overflow-hidden",
      "rounded-[var(--radius-card)] bg-[var(--color-panel)]",
      "group-hover:outline group-hover:outline-[length:var(--focus-width)]",
      "group-hover:outline-offset-[var(--focus-offset)] group-hover:outline-[var(--color-focus)]",
      "group-focus-visible:outline group-focus-visible:outline-[length:var(--focus-width)]",
      "group-focus-visible:outline-offset-[var(--focus-offset)] group-focus-visible:outline-[var(--color-focus)]",
    ],
    image: "h-full w-full object-cover",
    copy: "space-y-1 px-1 pt-4",
    title: "line-clamp-3 text-[length:var(--type-card-title)]",
  },
});
const classes = styles();

interface RailLabel {
  label: string;
}

type LiveRailProps = DiscoveryQuery & RailLabel;

function RailSkeleton(props: Pick<LiveRailProps, "section"> & RailLabel) {
  const { section, label } = props;
  return <CarouselSkeleton label={label} size={section === "trailers" ? "wide" : "compact"} />;
}

export function DeferredRail(props: LiveRailProps) {
  const { label: _label, ...query } = props;
  const root = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);
  const result = useQuery({
    ...queryOptions.rail(query),
    enabled: (read) => visible && MediaApi.shouldRead(read),
  });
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
      <Rail {...props} result={result} />
    </div>
  );
}

export function LiveRail(props: LiveRailProps) {
  const { label: _label, ...query } = props;
  const result = useRail(query);
  return <Rail {...props} result={result} />;
}

function useRail(input: DiscoveryQuery) {
  return useQuery(queryOptions.rail(input));
}

interface RailQueryResult {
  result: ReturnType<typeof useRail>;
}

function Rail(props: LiveRailProps & RailQueryResult) {
  const { section, category, label, result } = props;
  const hasDetailLinks =
    result.isSuccess && (section !== "trailers" || result.data.items.some((item) => !item.trailer));

  function selectHomeReturnTo(location: ParsedLocation) {
    return hasDetailLinks ? Navigation.links.home({ returnTo: location.href }) : "/";
  }

  const returnTo = useLocation({ select: selectHomeReturnTo });
  const router = useRouter();
  if (result.isPending) return <RailSkeleton section={section} label={label} />;
  if (result.isError) return null;
  if (result.data.items.length === 0) return <span data-empty-rail hidden />;
  return (
    <Carousel
      key={category}
      size={section === "trailers" ? "wide" : "compact"}
      aria-label={label}
      navigationRow={section}
    >
      {result.data.items.map((item) => {
        const destination = linkOptions({
          to: item.kind === "tv" ? "/tv/$id" : "/movies/$id",
          params: { id: String(item.id) },
          search: returnTo === "/" ? {} : { returnTo },
        });
        return (
          <CarouselItem key={`${item.kind}-${item.id}`} className="card-reveal">
            {section === "trailers" && item.trailer ? (
              <Trailers.UI.VideoCard
                title={item.title}
                artwork={item.artwork}
                video={item.trailer}
                navId={`trailer-${item.kind}-${item.id}`}
                row="trailers"
              />
            ) : (
              <PosterCard
                item={item}
                destination={router.buildLocation(destination).href}
                onFocus={() => {
                  void router.preloadRoute(destination).catch(() => {});
                }}
                data-nav-id={`${section}-${item.kind}-${item.id}`}
                data-nav-row={section}
              />
            )}
          </CarouselItem>
        );
      })}
    </Carousel>
  );
}

interface PosterCardProps extends Omit<ComponentProps<typeof CardLink>, "href"> {
  destination: string;
  item: Pick<DiscoveryItem, "title" | "year" | "poster" | "kind" | "rating">;
}

export function PosterCard(props: PosterCardProps) {
  const { item, destination, onClick, ...link } = props;
  const router = useRouter();
  return (
    <CardLink
      {...link}
      href={routeHref(destination)}
      onClick={(event) => {
        onClick?.(event);
        const card = event.currentTarget;
        if (
          browserOwnsClick(event.nativeEvent) ||
          card.hasAttribute("download") ||
          (card.target && card.target.toLowerCase() !== "_self") ||
          typeof document.startViewTransition !== "function" ||
          !allowsNavigationMotion(window)
        )
          return;

        event.preventDefault();
        const image = card.querySelector("img");
        const detailPreview: DetailPreview = {
          title: item.title,
          poster: image?.naturalWidth ? image.currentSrc : (item.poster ?? null),
        };
        const state: HistoryState = { detailPreview };
        document.querySelector("[data-opening-detail]")?.removeAttribute("data-opening-detail");
        card.setAttribute("data-opening-detail", "");
        void router
          .navigate({
            href: destination,
            viewTransition: true,
            state,
          })
          .finally(() => card.removeAttribute("data-opening-detail"))
          .catch(() => {});
      }}
      aria-label={`Explore ${item.title}`}
      aria-description={[
        item.kind === "movie" ? "Movie" : "TV show",
        item.rating === undefined ? "" : `Audience score ${item.rating.toFixed(1)}`,
        item.year,
      ]
        .filter(Boolean)
        .join(", ")}
      className="group bg-transparent hover:bg-transparent hover:outline-0 focus-visible:shadow-none focus-visible:outline-0"
    >
      <span className={classes.poster()} data-focus-ring="" data-slot="card-poster">
        {item.poster ? (
          <>
            <MediaImage
              className={classes.image({ class: "peer" })}
              src={item.poster}
              kind="poster"
              sizes={carouselImageSizes.compact}
              alt=""
              loading="lazy"
            />
            <span
              aria-hidden="true"
              className="absolute inset-0 hidden bg-[var(--color-panel-hover)] peer-data-[media-state=pending]:block motion-safe:animate-pulse"
            />
          </>
        ) : (
          <span>No poster</span>
        )}
        <CardCorner>{item.kind === "movie" ? <ClapperboardIcon /> : <TvIcon />}</CardCorner>
      </span>
      <div className={classes.copy()}>
        <div className={classes.title({ class: "w-fit max-w-full" })} data-slot="card-title">
          <Text as="h3" size="cardTitle">
            {item.title}
          </Text>
        </div>
        <div className="flex items-center gap-4 text-[length:var(--type-card-subtitle)] leading-normal text-[var(--color-muted)]">
          {item.rating !== undefined && (
            <span className="inline-flex items-center gap-1">
              <StarIcon aria-hidden="true" className="size-[0.9em]" />
              <span className="sr-only">Audience score </span>
              {item.rating.toFixed(1)}
            </span>
          )}
          {item.year && (
            <span className="inline-flex items-center gap-1">
              <CalendarIcon aria-hidden="true" className="size-[0.9em]" />
              <span className="sr-only">Release year </span>
              {item.year}
            </span>
          )}
        </div>
      </div>
    </CardLink>
  );
}

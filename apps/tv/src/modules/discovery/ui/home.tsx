import { useEffect, useReducer } from "preact/hooks";
import { useLocation } from "preact-iso";
import { useQuery } from "@tanstack/preact-query";
import { ClapperboardIcon, TvIcon } from "lucide-preact";
import { tv } from "tailwind-variants";
import { ButtonLink } from "../../../components/button/button";
import { DetailFacts } from "../../../components/detail-intro/detail-facts";
import { NetworkFailure } from "../../../components/network-failure/network-failure";
import { Page, Stack } from "../../../components/layout/layout";
import { Text } from "../../../components/typography/typography";
import { Launcher } from "../../launcher/main";
import { routeHref } from "../../../lib/file-location";
import { Trending, TrailerCollection, PopularCollection } from "./collections";
import { Navigation } from "../../navigation/main";
import { MediaCatalog, type DiscoveryItem } from "../../media-catalog/main";
import { Backdrop } from "../../../components/backdrop/backdrop";
import { usePrototypeVariant } from "../../../components/prototype/prototype";
import { PrototypeHighlight } from "./home-prototype";

const styles = tv({
  slots: {
    hero: "min-h-[clamp(36rem,60vh,48rem)]",
    content: "pb-20 pt-12 lg:pt-16",
    copy: "max-w-[52rem]",
    title: "max-w-[48rem] text-[length:var(--type-title)]",
    loadingTitle: "h-[2.1em] text-[length:var(--type-title)]",
    captionSpace: "h-[1.35em] text-[length:var(--type-caption)]",
    tagline: "min-h-[1.5em] max-w-[45ch]",
  },
});
const classes = styles();
const shelves = tv({
  base: "relative pb-10",
  variants: { overlap: { true: "-mt-16" } },
});

function useDetails(item: DiscoveryItem | undefined, enabled = true) {
  const id = item ? String(item.id) : undefined;
  const film = useQuery({
    ...MediaCatalog.film({ id }),
    enabled: enabled && item?.kind === "movie",
  });
  const show = useQuery({
    ...MediaCatalog.show({ id, region: "US" }),
    enabled: enabled && item?.kind === "tv",
  });
  const result = item?.kind === "movie" ? film : show;
  return {
    details: item?.kind === "movie" ? film.data?.film : show.data?.show,
    unavailable: result.isLoadingError,
    refetch: result.refetch,
  };
}

interface Rotation {
  index: number;
  elapsed: boolean;
}
type RotationEvent = { type: "elapsed" } | { type: "ready"; index: number };

function rotate(state: Rotation, event: RotationEvent): Rotation {
  if (event.type === "elapsed") return { ...state, elapsed: true };
  if (!state.elapsed) return state;
  return { index: event.index, elapsed: false };
}

export function Home() {
  const recovery = MediaCatalog.useDiscoveryRecovery();
  const trending = MediaCatalog.useDiscovery({ section: "trending", category: "today" });
  return (
    <>
      <div hidden={recovery.unavailable}>
        <Highlight suspended={recovery.unavailable} items={trending.data?.items} />
      </div>
      {recovery.unavailable && (
        <Page>
          <NetworkFailure
            title="Unable to load recommendations"
            onRetry={() => recovery.retry()}
            navId="retry-home"
          />
        </Page>
      )}
      <Page
        class={shelves({
          overlap:
            !recovery.unavailable && (trending.isPending || Boolean(trending.data?.items.length)),
        })}
      >
        <Stack space="section">
          <Launcher.UI.Apps />
          <div hidden={recovery.unavailable}>
            <Stack space="section">
              <Trending />
              <TrailerCollection />
              <PopularCollection />
            </Stack>
          </div>
        </Stack>
      </Page>
    </>
  );
}

interface HighlightProps {
  suspended: boolean;
  items: DiscoveryItem[] | undefined;
}

function useHighlight(suspended: boolean, items: DiscoveryItem[] | undefined) {
  const [rotation, dispatch] = useReducer(rotate, { index: 0, elapsed: false });
  const index = items?.length ? rotation.index % items.length : 0;
  const selected = items?.[index];
  const nextIndex = items?.length ? (index + 1) % items.length : 0;
  const { details, unavailable, refetch } = useDetails(selected);
  const { details: next } = useDetails(items?.[nextIndex], Boolean(details) && nextIndex !== index);

  useEffect(
    function scheduleHighlight() {
      if (suspended || !details || rotation.elapsed || !items || items.length < 2) return;
      const timer = setTimeout(() => dispatch({ type: "elapsed" }), 10000);
      return () => clearTimeout(timer);
    },
    [details, items, rotation.elapsed, suspended],
  );

  useEffect(
    function advanceReadyHighlight() {
      if (!suspended && next) dispatch({ type: "ready", index: nextIndex });
    },
    [rotation.elapsed, next, nextIndex, suspended],
  );

  return { details, selected, unavailable, refetch };
}

function Highlight(props: HighlightProps) {
  const { suspended, items } = props;
  const variant = usePrototypeVariant();
  const { url } = useLocation();
  const { details, selected, unavailable, refetch } = useHighlight(suspended, items);
  if (items?.length === 0) return null;
  if (unavailable && !suspended)
    return (
      <Page class={classes.hero()}>
        <NetworkFailure
          title="Unable to load the featured title"
          onRetry={() => {
            refetch().catch(() => {});
          }}
          navId="retry-highlight"
        />
      </Page>
    );
  if (!details || !selected) return <HighlightLoading />;
  const movie = selected.kind === "movie";
  const copy = (
    <Stack class={classes.copy()}>
      <header data-slot="detail-header">
        <Stack space="tight">
          <Text as="p" size="caption" tone="muted" class="font-semibold">
            {movie ? "Movie" : "TV series"}
          </Text>
          <div class={classes.title()}>
            <Text as="h1" size="title" id="featured-title">
              {details.title}
            </Text>
          </div>
          <DetailFacts
            label={movie ? "Movie information" : "TV show information"}
            certification={details.certification}
            genres={details.genres}
            {...("runtime" in details ? { runtime: details.runtime } : {})}
          />
        </Stack>
      </header>
      <div class={classes.tagline()}>
        {details.tagline && (
          <Text as="p" tone="muted">
            {details.tagline}
          </Text>
        )}
      </div>
      <div>
        <ButtonLink
          variant="secondary"
          size="small"
          href={routeHref(
            Navigation.links.detail({
              path: `/${movie ? "movies" : "tv"}/${selected.id}`,
              returnTo: url,
            }),
          )}
          data-nav-id="featured-details"
          data-nav-row="featured"
          data-nav-fallback="content"
        >
          {movie ? (
            <ClapperboardIcon aria-hidden="true" size={20} />
          ) : (
            <TvIcon aria-hidden="true" size={20} />
          )}
          See more
        </ButtonLink>
      </div>
    </Stack>
  );
  if (variant)
    return (
      <PrototypeHighlight variant={variant} image={details.artwork}>
        {copy}
      </PrototypeHighlight>
    );
  return (
    <Backdrop class={classes.hero()} image={details.artwork} labelledBy="featured-title">
      <Page class={classes.content()}>{copy}</Page>
    </Backdrop>
  );
}

function HighlightLoading() {
  return (
    <Backdrop class={classes.hero()} image={null} labelledBy="featured-loading">
      <Page class={classes.content()}>
        <Stack class={classes.copy()}>
          <div class={classes.captionSpace()} />
          <div class={classes.loadingTitle()} />
          <div class={classes.captionSpace()} />
          <div class={classes.tagline()} />
          <div class="h-11" />
        </Stack>
      </Page>
      <output
        id="featured-loading"
        class="sr-only"
        aria-busy="true"
        aria-label="Loading featured title"
      >
        Loading featured title
      </output>
    </Backdrop>
  );
}

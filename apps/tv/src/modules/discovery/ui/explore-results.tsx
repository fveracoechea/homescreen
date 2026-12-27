import { useLocation, useRouter, type ParsedLocation } from "@tanstack/react-router";
import { useLayoutEffect, useRef, type MouseEvent } from "react";
import type { ExploreFilters } from "@homescreen/contracts/media/main";
import { Button } from "../../../components/button/button";
import { TileSkeleton } from "../../../components/carousel/carousel";
import { browserOwnsClick, routeHref } from "../../../lib/file-history";
import { useExploreTitles } from "./explore-pagination";
import type { DiscoveryItem } from "../query-options/main";
import { PosterCard } from "./live-rail";

interface PageProps {
  items: readonly DiscoveryItem[];
  offset: number;
}

interface ResultsProps {
  filters: ExploreFilters;
  page: number;
  onRequestPage: () => void;
}

let visit: { key: string | undefined; top: number; id: string } | undefined;
const columns = 6;

function ResultPage(props: PageProps) {
  const { items, offset } = props;
  const router = useRouter();

  function rememberVisit(event: MouseEvent<HTMLAnchorElement>) {
    if (browserOwnsClick(event.nativeEvent)) return;
    const id = event.currentTarget.dataset.navId;
    if (id) visit = { key: router.history.location.state.__TSR_key, top: window.scrollY, id };
  }

  return items.map((item, columnOffset) => {
    const index = offset + columnOffset;
    const id = `explore-${item.kind}-${item.id}`;
    const destination = router.buildLocation({
      to: item.kind === "movie" ? "/movies/$id" : "/tv/$id",
      params: { id: String(item.id) },
    });
    return (
      <li key={id} className="card-reveal min-w-0">
        <PosterCard
          item={item}
          href={routeHref(destination.href)}
          data-nav-id={id}
          data-nav-row={`posters-${Math.floor(index / columns)}`}
          data-nav-action={String(index % columns)}
          onClick={rememberVisit}
        />
      </li>
    );
  });
}

interface RecoveryProps {
  retry: () => void;
}

function Recovery(props: RecoveryProps) {
  const { retry } = props;
  return (
    <div className="grid justify-items-center gap-5 py-12">
      <h2>Titles unavailable</h2>
      <Button data-nav-id="explore-recovery" data-nav-row="recovery" onClick={retry}>
        Try again
      </Button>
    </div>
  );
}

const placeholderClass =
  "relative min-w-0 [--poster-copy-height:calc(1.25rem+3.9*var(--type-card-title)+1.5*var(--type-card-subtitle))]";

interface PlaceholderTilesProps {
  count: number;
  className?: string;
}

function PlaceholderTiles(props: PlaceholderTilesProps) {
  const { count, className } = props;
  return Array.from({ length: count }, (_, index) => (
    <li key={index} aria-hidden="true" className={placeholderClass}>
      <div className={className}>
        <TileSkeleton size="compact" />
      </div>
    </li>
  ));
}

function selectHistoryKey(location: ParsedLocation) {
  return location.state.__TSR_key;
}

export function Results(props: ResultsProps) {
  const { filters, page, onRequestPage } = props;
  const titles = useExploreTitles({ filters, page });
  const { pages, itemCount } = titles;
  const append = titles.status === "ready" && titles.hasMore ? onRequestPage : undefined;
  const grid = useRef<HTMLOListElement>(null);
  const lastFocused = useRef<HTMLAnchorElement>(null);
  const key = useLocation({ select: selectHistoryKey });
  const lastRow = Math.floor((itemCount - 1) / columns);
  const lastRowStart = lastRow * columns;

  useLayoutEffect(
    function restoreGrid() {
      const saved = visit;
      if (!saved || saved.key !== key || !itemCount) return;
      const frame = requestAnimationFrame(() => {
        const tile = grid.current?.querySelector<HTMLElement>(`[data-nav-id="${saved.id}"]`);
        if (!tile) return;
        tile.focus({ preventScroll: true });
        window.scrollTo({ top: saved.top, behavior: "instant" });
        visit = undefined;
      });
      return () => cancelAnimationFrame(frame);
    },
    [key, itemCount],
  );

  useLayoutEffect(
    function watchLastRow() {
      const list = grid.current;
      if (!list) return;
      let requested = false;

      function requestPage() {
        if (requested || !append) return;
        requested = true;
        append();
      }

      const first = list.children[lastRowStart];
      const observer =
        append && first && typeof IntersectionObserver !== "undefined"
          ? new IntersectionObserver((entries) => {
              if (entries.some((entry) => entry.isIntersecting)) requestPage();
            })
          : undefined;

      function onFocus(event: FocusEvent) {
        if (!(event.target instanceof HTMLAnchorElement)) return;
        lastFocused.current = event.target;
        if (event.target.dataset.navRow === `posters-${lastRow}`) requestPage();
      }

      list.addEventListener("focusin", onFocus);
      if (first) observer?.observe(first);
      return () => {
        requested = true;
        observer?.disconnect();
        list.removeEventListener("focusin", onFocus);
      };
    },
    [append, lastRow, lastRowStart, pages],
  );

  function recover() {
    if (titles.status !== "failed") return;
    const poster = lastFocused.current;
    if (poster && grid.current?.contains(poster)) poster.focus();
    else document.querySelector<HTMLElement>("[data-nav-id=title-search]")?.focus();
    titles.retry();
  }

  const retryInGrid = titles.status === "failed" && itemCount > 0 && titles.reserved > 0;
  return (
    <div
      id="explore-results"
      role="tabpanel"
      aria-labelledby={`kind-tab-${filters.kind} sort-tab-${filters.sort}`}
    >
      <ol
        ref={grid}
        aria-busy={titles.status === "pending" && itemCount === 0}
        className="tile-collection grid grid-cols-6 items-start gap-x-6 gap-y-10"
      >
        {pages.map((page) => (
          <ResultPage key={page.number} items={page.items} offset={page.offset} />
        ))}
        {titles.status === "pending" ? <PlaceholderTiles count={titles.reserved} /> : null}
        {retryInGrid ? (
          <>
            <li className={placeholderClass}>
              <div aria-hidden="true" className="invisible">
                <TileSkeleton size="compact" />
              </div>
              <div className="absolute inset-0 grid place-content-center text-center">
                <Recovery retry={recover} />
              </div>
            </li>
            <PlaceholderTiles count={titles.reserved - 1} className="invisible" />
          </>
        ) : null}
      </ol>
      {titles.status === "pending" ? (
        <output aria-label="Loading titles" className="sr-only">
          {itemCount ? "Loading more titles…" : "Loading titles…"}
        </output>
      ) : titles.status === "failed" && !retryInGrid ? (
        <Recovery retry={recover} />
      ) : titles.status === "ready" && !itemCount ? (
        <h2 className="py-12 text-center">No matches</h2>
      ) : null}
    </div>
  );
}

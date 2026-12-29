import { useLocation, useRouter, type ParsedLocation } from "@tanstack/react-router";
import { useLayoutEffect, useRef, type MouseEvent } from "react";
import type { ExploreFilters } from "@homescreen/contracts/media/main";
import { RetryButton } from "../../../components/network-failure/retry-button";
import { TileSkeleton } from "../../../components/carousel/carousel";
import { browserOwnsClick } from "../../../lib/file-history";
import { useExploreTitles } from "./explore-pagination";
import type { DiscoveryItem } from "../query-options/main";
import { PosterCard } from "./live-rail";

interface PageProps {
  items: readonly DiscoveryItem[];
  offset: number;
  stale: boolean;
}

interface ResultsProps {
  filters: ExploreFilters;
  page: number;
  onRequestPage: () => void;
}

let visit: { key: string | undefined; top: number; id: string } | undefined;
const columns = 6;

function ResultPage(props: PageProps) {
  const { items, offset, stale } = props;
  const router = useRouter();

  function rememberVisit(event: MouseEvent<HTMLAnchorElement>) {
    if (browserOwnsClick(event.nativeEvent)) return;
    const id = event.currentTarget.dataset.navId;
    if (id) visit = { key: router.history.location.state.__TSR_key, top: window.scrollY, id };
  }

  return items.map((item, columnOffset) => {
    const index = offset + columnOffset;
    const id = `explore-${item.kind}-${item.id}`;
    const destination = stale
      ? undefined
      : router.buildLocation({
          to: item.kind === "movie" ? "/movies/$id" : "/tv/$id",
          params: { id: String(item.id) },
        });
    return (
      <li key={id} className="min-w-0">
        <PosterCard
          item={item}
          destination={destination?.href}
          aria-disabled={stale}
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
  pending: boolean;
  focusAfter: () => HTMLElement | null | undefined;
}

function Recovery(props: RecoveryProps) {
  const { retry, pending, focusAfter } = props;
  return (
    <div className="grid justify-items-center gap-5 py-12">
      <h2>Titles unavailable</h2>
      <RetryButton
        data-nav-id="explore-recovery"
        data-nav-row="recovery"
        pending={pending}
        onClick={retry}
        focusAfter={focusAfter}
      />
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

interface GridNavigation {
  shown: ReturnType<typeof useExploreTitles>["shown"];
  stale: boolean;
  append: (() => void) | undefined;
}

function useGridNavigation(input: GridNavigation) {
  const { shown, stale, append } = input;
  const { pages, itemCount } = shown;
  const grid = useRef<HTMLOListElement>(null);
  const key = useLocation({ select: selectHistoryKey });
  const lastRow = Math.floor((itemCount - 1) / columns);
  const lastRowStart = lastRow * columns;

  useLayoutEffect(
    function restoreGrid() {
      const saved = visit;
      if (!saved || saved.key !== key || !itemCount || stale) return;
      const frame = requestAnimationFrame(() => {
        const tile = grid.current?.querySelector<HTMLElement>(`[data-nav-id="${saved.id}"]`);
        if (!tile) return;
        tile.focus({ preventScroll: true });
        window.scrollTo({ top: saved.top, behavior: "instant" });
        visit = undefined;
      });
      return () => cancelAnimationFrame(frame);
    },
    [key, itemCount, stale],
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
  return grid;
}

interface ResultsStatusProps {
  stale: boolean;
  status: ReturnType<typeof useExploreTitles>["titles"]["status"];
  itemCount: number;
}

function ResultsStatus(props: ResultsStatusProps) {
  const { stale, status, itemCount } = props;
  if (status === "pending" && stale)
    return <output className="absolute bottom-full mb-2">Updating results…</output>;
  if (status === "pending")
    return (
      <output aria-label="Loading titles" className="sr-only">
        {itemCount ? "Loading more titles…" : "Loading titles…"}
      </output>
    );
  return status === "ready" && !itemCount && <h2 className="py-12 text-center">No matches</h2>;
}

export function Results(props: ResultsProps) {
  const { filters, page, onRequestPage } = props;
  const { titles, shown, stale } = useExploreTitles({ filters, page });
  const { pages, itemCount } = shown;
  const append = titles.status === "ready" && titles.hasMore ? onRequestPage : undefined;
  const grid = useGridNavigation({ shown, stale, append });

  function focusAfterRetry() {
    return (
      grid.current?.children[titles.itemCount]?.querySelector<HTMLElement>("[data-nav-id]") ??
      document.querySelector<HTMLElement>("[data-nav-id=title-search]")
    );
  }

  const retryInGrid = titles.status === "failed" && titles.itemCount > 0;
  const loadingTiles = titles.status === "pending" && !stale ? titles.reserved : 0;
  const recovery = titles.status === "failed" && (
    <Recovery retry={titles.retry} pending={titles.retrying} focusAfter={focusAfterRetry} />
  );
  return (
    <div
      id="explore-results"
      role="tabpanel"
      aria-labelledby={`kind-tab-${filters.kind} sort-tab-${filters.sort}`}
      className="relative"
    >
      <ol
        ref={grid}
        aria-busy={loadingTiles > 0 && itemCount === 0}
        className={`tile-collection grid grid-cols-6 items-start gap-x-6 gap-y-10${stale ? " opacity-70" : ""}`}
      >
        {pages.map((page) => (
          <ResultPage key={page.number} items={page.items} offset={page.offset} stale={stale} />
        ))}
        <PlaceholderTiles count={loadingTiles} />
        {retryInGrid ? (
          <>
            <li key={titles.itemCount} className={placeholderClass}>
              <div aria-hidden="true" className="invisible">
                <TileSkeleton size="compact" />
              </div>
              <div className="absolute inset-0 grid place-content-center text-center">
                {recovery}
              </div>
            </li>
            <PlaceholderTiles count={titles.reserved - 1} className="invisible" />
          </>
        ) : null}
      </ol>
      {!retryInGrid && recovery}
      <ResultsStatus stale={stale} status={titles.status} itemCount={itemCount} />
    </div>
  );
}

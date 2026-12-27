import { useLocation, useRouter } from "@tanstack/react-router";
import { useLayoutEffect } from "react";
import type { ExploreFilters } from "@homescreen/contracts/media/main";
import { Button } from "../../components/button/button";
import { TileSkeleton } from "../../components/carousel/carousel";
import { routeHref } from "../../lib/file-history";
import { Discovery, type DiscoveryItem } from "../../modules/discovery/main";

interface ResultsProps {
  items: readonly DiscoveryItem[];
  filters: ExploreFilters;
  pending: number;
  retry: (() => void) | undefined;
  append: (() => void) | undefined;
}

let visit: { key: string | undefined; top: number; id: string } | undefined;

export function Results(props: ResultsProps) {
  const { items, filters, pending, retry, append } = props;
  const router = useRouter();
  const key = useLocation().state.__TSR_key;
  useLayoutEffect(
    function restoreGrid() {
      const saved = visit;
      if (!saved || saved.key !== key || pending) return;
      const frame = requestAnimationFrame(() => {
        const tile = document.querySelector<HTMLElement>(`[data-nav-id="${saved.id}"]`);
        if (!tile) return;
        tile.focus({ preventScroll: true });
        window.scrollTo({ top: saved.top, behavior: "instant" });
        visit = undefined;
      });
      return () => cancelAnimationFrame(frame);
    },
    [key, pending],
  );

  function observe(node: HTMLLIElement | null) {
    if (!node || !append || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) {
        observer.disconnect();
        append();
      }
    });
    observer.observe(node);
    return () => {
      observer.takeRecords();
      observer.disconnect();
    };
  }

  const lastRow = Math.floor((items.length - 1) / 6) * 6;
  return (
    <div
      id="explore-results"
      role="tabpanel"
      aria-labelledby={`kind-tab-${filters.kind} sort-tab-${filters.sort}`}
    >
      <ol
        aria-busy={pending > 0}
        className="tile-collection grid grid-cols-6 items-start gap-x-6 gap-y-10"
      >
        {items.map((item, index) => {
          const id = `explore-${item.kind}-${item.id}`;
          const destination = router.buildLocation({
            to: item.kind === "movie" ? "/movies/$id" : "/tv/$id",
            params: { id: String(item.id) },
          });
          return (
            <li
              key={id}
              ref={append && index === lastRow ? observe : undefined}
              className="card-reveal min-w-0"
            >
              <Discovery.UI.PosterCard
                item={item}
                href={routeHref(destination.href)}
                data-nav-id={id}
                data-nav-row={`posters-${Math.floor(index / 6)}`}
                data-nav-action={String(index % 6)}
                onFocus={index >= lastRow ? append : undefined}
                onClick={() => {
                  visit = { key, top: window.scrollY, id };
                }}
              />
            </li>
          );
        })}
        {Array.from({ length: pending }, (_, index) => (
          <li
            key={index}
            aria-hidden="true"
            className="min-w-0 [--poster-copy-height:calc(1.25rem+3.9*var(--type-card-title)+1.5*var(--type-card-subtitle))]"
          >
            <TileSkeleton size="compact" />
          </li>
        ))}
      </ol>
      {pending > 0 && (
        <output aria-label="Loading titles" className="sr-only">
          {items.length ? "Loading more titles…" : "Loading titles…"}
        </output>
      )}
      {!pending && (retry || !items.length) && (
        <div className="grid justify-items-center gap-5 py-12">
          <h2>{retry ? "Titles unavailable" : "No matches"}</h2>
          {retry && (
            <Button data-nav-id="explore-recovery" data-nav-row="recovery" onClick={retry}>
              Try again
            </Button>
          )}
        </div>
      )}
    </div>
  );
}

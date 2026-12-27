import {
  explorePages,
  explorePageSize,
  type ExploreFilters,
  type ExploreOutput,
} from "@homescreen/contracts/media/main";
import { useQueries, type UseQueryResult } from "@tanstack/react-query";
import { queryOptions } from "../query-options/main";

function combineTitles(results: readonly UseQueryResult<typeof ExploreOutput.Type>[]) {
  const pages = [];
  let total: number | undefined;
  let itemCount = 0;
  for (const [index, { data }] of results.entries()) {
    if (!data) break;
    pages.push({ number: index + 1, items: data.items, offset: itemCount });
    itemCount += data.items.length;
    total = data.total;
  }

  const next = results[pages.length];
  const end = results.length * explorePageSize;
  const reserved = Math.max(0, Math.min(total ?? end, end) - pages.length * explorePageSize);
  const titles = { pages, itemCount };
  if (next?.isError && !next.isFetching) {
    const { refetch } = next;
    return {
      ...titles,
      status: "failed" as const,
      reserved,
      retry() {
        refetch().catch(() => {});
      },
    };
  }
  if (reserved > 0) return { ...titles, status: "pending" as const, reserved };
  const hasMore =
    !next && results.length < explorePages.length && total !== undefined && total > end;
  return { ...titles, status: "ready" as const, hasMore };
}

interface TitlesInput {
  filters: ExploreFilters;
  page: number;
}

export function useExploreTitles(input: TitlesInput) {
  const { filters, page } = input;
  return useQueries({
    queries: explorePages
      .slice(0, page)
      .map((number) => queryOptions.explore({ ...filters, page: number })),
    combine: combineTitles,
  });
}

import {
  explorePages,
  explorePageSize,
  type ExploreFilters,
  type ExploreOutput,
} from "@homescreen/contracts/media/main";
import { hashKey, useQueries, type UseQueryResult } from "@tanstack/react-query";
import { useState } from "react";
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
  if (next && reserved > 0 && (next.isError || (next.isFetching && next.errorUpdatedAt > 0))) {
    const { refetch } = next;
    return {
      ...titles,
      status: "failed" as const,
      reserved,
      retrying: next.isFetching,
      retry: () => {
        refetch({ cancelRefetch: false }).catch(() => {});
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

interface ShownQueries {
  key: string;
  queries: ReturnType<typeof queryOptions.explore>[];
}

export function useExploreTitles(input: TitlesInput) {
  const { filters, page } = input;
  const queries = explorePages
    .slice(0, page)
    .map((number) => queryOptions.explore({ ...filters, page: number }));
  const titles = useQueries({ queries, combine: combineTitles });
  const key = hashKey(queries[0]?.queryKey ?? []);
  const [shown, setShown] = useState<ShownQueries>();
  const loaded = titles.pages.length;
  if (loaded && (shown?.key !== key || shown.queries.length !== loaded))
    setShown({ key, queries: queries.slice(0, loaded) });

  const previous = useQueries({
    queries:
      !loaded && shown && shown.key !== key
        ? shown.queries.map((query) => ({ ...query, enabled: false }))
        : [],
    combine: combineTitles,
  });
  const stale = previous.pages.length > 0;
  return { titles, shown: stale ? previous : titles, stale };
}

import { queryOptions } from "@tanstack/preact-query";
import type { MediaApi, TvDetails, TvId, TvQuery } from "../../media-api/main";

interface DetailsInput<Selected> {
  id: TvId;
  language?: TvQuery["language"];
  select?: (data: TvDetails) => Selected;
}

function create(api?: ReturnType<typeof MediaApi.create>) {
  function read(id: TvId, language: string, signal: AbortSignal) {
    if (!api) throw new Error("TV data source is unconfigured");
    return api.tvSeriesDetails({ params: { series_id: id }, query: { language }, signal });
  }
  function details<Selected = TvDetails>(input: DetailsInput<Selected>) {
    const { id, language, select } = input;
    const query = api?.normalizeTv({ language }) ?? { language: language ?? "en-US" };
    return queryOptions({
      queryKey: ["media", "v3", "tv-series-details", { id, language: query.language }],
      queryFn: ({ signal }) => read(id, query.language, signal),
      staleTime: 60_000,
      retry: false,
      refetchOnMount: false,
      refetchOnWindowFocus: false,
      refetchOnReconnect: false,
      ...(select ? { select } : {}),
    });
  }
  return { details };
}

export const QueryOptions = { create };

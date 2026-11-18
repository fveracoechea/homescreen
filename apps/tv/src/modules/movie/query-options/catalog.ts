import { queryOptions } from "@tanstack/preact-query";
import { MediaSchemas } from "../../media-api/schemas";
import type {
  MediaApi,
  DiscoveryQuery,
  MovieDiscovery,
  SearchQuery,
  MovieSearch,
} from "../../media-api/main";

interface DiscoverySelection<Selected> {
  select?: (data: MovieDiscovery) => Selected;
}
type DiscoveryInput<Selected> = DiscoveryQuery & DiscoverySelection<Selected>;
interface SearchSelection<Selected> {
  select?: (data: MovieSearch) => Selected;
}
type SearchInput<Selected> = SearchQuery & SearchSelection<Selected>;

function create(api?: ReturnType<typeof MediaApi.create>) {
  function readSearch(query: SearchQuery, signal: AbortSignal) {
    if (!api) throw new Error("Movie data source is unconfigured");
    return api.searchMovies({ query, signal });
  }
  function readDiscovery(query: DiscoveryQuery, signal: AbortSignal) {
    if (!api) throw new Error("Movie data source is unconfigured");
    return api.discoverMovies({ query, signal });
  }
  function search<Selected = MovieSearch>(input: SearchInput<Selected>) {
    const { select, ...filters } = input;
    const query = MediaSchemas.searchMovie["@get/3/search/movie"].query.parse(filters);
    return queryOptions({
      queryKey: ["media", "v3", "search-movie", query],
      queryFn: ({ signal }) => readSearch(query, signal),
      staleTime: 60_000,
      retry: false,
      refetchOnMount: false,
      refetchOnWindowFocus: false,
      refetchOnReconnect: false,
      ...(select ? { select } : {}),
    });
  }
  function discover<Selected = MovieDiscovery>(input: DiscoveryInput<Selected>) {
    const { select, ...filters } = input;
    const query = MediaSchemas.discoverMovie["@get/3/discover/movie"].query.parse(filters);
    return queryOptions({
      queryKey: ["media", "v3", "discover-movie", query],
      queryFn: ({ signal }) => readDiscovery(query, signal),
      staleTime: 60_000,
      retry: false,
      refetchOnMount: false,
      refetchOnWindowFocus: false,
      refetchOnReconnect: false,
      ...(select ? { select } : {}),
    });
  }
  return { discover, search };
}
export const Catalog = { create };

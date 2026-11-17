import { queryOptions, type QueryClient } from "@tanstack/preact-query";
import { Catalog } from "./catalog";
import type {
  MediaApi,
  MovieDetails,
  MovieId,
  FavoriteMovies,
  FavoritesQuery,
} from "../../media-api/main";

interface DetailsInput<Selected> {
  id: MovieId;
  select?: (data: MovieDetails) => Selected;
}
type Api = ReturnType<typeof MediaApi.create>;
interface FavoritesInput<Selected> {
  page?: FavoritesQuery["page"];
  sort?: FavoritesQuery["sort_by"];
  language?: FavoritesQuery["language"];
  select?: (data: FavoriteMovies) => Selected;
}

function create(api?: Api) {
  const clients = new Set<QueryClient>();
  let scope = api?.session.getSnapshot() ?? "unconfigured";
  function clearScope() {
    for (const client of clients) {
      const filters = { queryKey: ["media", "v4", "account-favorite-movies", scope] };
      client.cancelQueries(filters).catch(() => {});
      client.removeQueries(filters);
    }
    scope = api?.session.getSnapshot() ?? "unconfigured";
  }
  const unsubscribe = api?.session.subscribe(clearScope);
  function readFavorites(
    query: FavoritesQuery,
    currentScope: string,
    signal: AbortSignal,
    client: QueryClient,
  ) {
    if (!api) throw new Error("Movie data source is unconfigured");
    clients.add(client);
    return api.accountFavoriteMovies({ query, scope: currentScope, signal });
  }
  function favorites<Selected = FavoriteMovies>(input: FavoritesInput<Selected>) {
    const { page, sort, language, select } = input;
    const query = api?.normalizeFavorites({ page, sort_by: sort, language }) ?? {
      page: page ?? 1,
      sort_by: sort ?? "created_at.asc",
      language: language ?? "en-US",
    };
    const currentScope = scope;
    return queryOptions({
      queryKey: ["media", "v4", "account-favorite-movies", currentScope, query],
      queryFn: ({ signal, client }) => readFavorites(query, currentScope, signal, client),
      staleTime: 60_000,
      retry: false,
      refetchOnMount: false,
      refetchOnWindowFocus: false,
      refetchOnReconnect: false,
      ...(select ? { select } : {}),
    });
  }
  function read(id: MovieId, signal: AbortSignal) {
    if (!api) throw new Error("Movie data source is unconfigured");
    return api.movieDetails({ params: { movie_id: id }, query: { language: "en-US" }, signal });
  }
  function details<Selected = MovieDetails>(input: DetailsInput<Selected>) {
    const { id, select } = input;
    return queryOptions({
      queryKey: ["media", "v3", "movie-details", { id, language: "en-US" }],
      queryFn: ({ signal }) => read(id, signal),
      staleTime: 60_000,
      retry: false,
      refetchOnMount: false,
      refetchOnWindowFocus: false,
      refetchOnReconnect: false,
      ...(select ? { select } : {}),
    });
  }
  return {
    ...Catalog.create(api),
    details,
    favorites,
    lifecycle: {
      dispose() {
        clearScope();
        unsubscribe?.();
        clients.clear();
      },
    },
  };
}

export const QueryOptions = { create };

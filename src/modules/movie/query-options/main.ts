import { queryOptions } from "@tanstack/preact-query";
import type { MediaApi, MovieDetails, MovieId } from "../../media-api/main";

interface DetailsInput<Selected> {
  id: MovieId;
  select?: (data: MovieDetails) => Selected;
}
type Api = ReturnType<typeof MediaApi.create>;

function create(api?: Api) {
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
  return { details };
}

export const QueryOptions = { create };

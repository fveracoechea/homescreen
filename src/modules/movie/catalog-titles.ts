import type { MovieDiscovery, MovieSearch } from "../media-api/main";

export function catalogTitles(data: MovieDiscovery | MovieSearch) {
  return data.results?.map((movie) => movie.title ?? "Untitled movie") ?? [];
}

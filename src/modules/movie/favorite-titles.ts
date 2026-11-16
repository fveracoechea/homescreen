import type { FavoriteMovies } from "../media-api/main";

export function favoriteTitles(data: FavoriteMovies) {
  return data.results?.map((movie) => movie.title ?? "Untitled movie") ?? [];
}

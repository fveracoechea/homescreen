import type { MovieDetails } from "../media-api/main";

export function title(data: MovieDetails) {
  return data.title ?? "Untitled movie";
}

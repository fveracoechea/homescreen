import type { TvDetails } from "../media-api/main";

export function title(data: TvDetails) {
  return data.name ?? "Untitled TV series";
}

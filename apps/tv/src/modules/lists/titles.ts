import type { ListDetails } from "../media-api/main";

export function titles(data: ListDetails) {
  return data.results?.map((item) => item.title ?? "Untitled item") ?? [];
}

import { createFileRoute } from "@tanstack/react-router";
import { MediaCatalog } from "../../modules/media-catalog/main";
import { Movie } from "../../modules/movie/main";
import { detailSearch, isMediaId } from "../-detail";

export const Route = createFileRoute("/movies/$id")({
  validateSearch: detailSearch,
  loader: ({ context: { queryClient }, params: { id } }) => {
    if (!isMediaId(id)) return;
    void queryClient.query(MediaCatalog.film({ id, region: "US" })).catch(() => {});
  },
  component: FilmRoute,
});

function FilmRoute() {
  const { id } = Route.useParams();
  return <Movie.UI.Film id={isMediaId(id) ? id : undefined} />;
}

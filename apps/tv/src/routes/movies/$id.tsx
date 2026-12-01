import { createFileRoute } from "@tanstack/react-router";
import { Movie } from "../../modules/movie/main";
import { detailSearch, isMediaId } from "../-detail";

export const Route = createFileRoute("/movies/$id")({
  validateSearch: detailSearch,
  component: FilmRoute,
});

function FilmRoute() {
  const { id } = Route.useParams();
  return <Movie.UI.Film id={isMediaId(id) ? id : undefined} />;
}

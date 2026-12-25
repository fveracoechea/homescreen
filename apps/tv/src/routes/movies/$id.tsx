import { createFileRoute } from "@tanstack/react-router";
import { Movie } from "../../modules/movie/main";
import { MediaApi } from "../../modules/media-api/main";
import { detailSearch, isMediaId } from "../-detail";

export const Route = createFileRoute("/movies/$id")({
  validateSearch: detailSearch,
  loader: ({ context: { queryClient }, params: { id } }) => {
    if (!isMediaId(id)) return;
    const options = Movie.queryOptions.detail({ id });
    if (MediaApi.shouldRead({ state: queryClient.getQueryState(options.queryKey) }))
      void queryClient.query(options).catch(() => {});
  },
  component: FilmRoute,
});

function FilmRoute() {
  const { id } = Route.useParams();
  return <Movie.UI.Film id={isMediaId(id) ? id : undefined} />;
}

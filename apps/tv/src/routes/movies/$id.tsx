import { createFileRoute, useLocation } from "@tanstack/react-router";
import { Movie } from "../../modules/movie/main";
import { MediaApi } from "../../modules/media-api/main";
import { selectDetailPreview } from "../../lib/detail-preview";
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
  const preview = useLocation({ select: selectDetailPreview });
  return <Movie.UI.Film key={id} id={isMediaId(id) ? id : undefined} preview={preview} />;
}

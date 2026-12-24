import { createFileRoute } from "@tanstack/react-router";
import { TvShow } from "../../modules/tv-show/main";
import { detailSearch, isMediaId } from "../-detail";

export const Route = createFileRoute("/tv/$id")({
  validateSearch: detailSearch,
  loader: ({ context: { queryClient }, params: { id } }) => {
    if (!isMediaId(id)) return;
    void queryClient.query(TvShow.queryOptions.detail({ id })).catch(() => {});
  },
  component: ShowRoute,
});

function ShowRoute() {
  const { id } = Route.useParams();
  return <TvShow.UI.Show id={isMediaId(id) ? id : undefined} />;
}

import { createFileRoute } from "@tanstack/react-router";
import { MediaCatalog } from "../../modules/media-catalog/main";
import { Tv } from "../../modules/tv/main";
import { detailSearch, isMediaId } from "../-detail";

export const Route = createFileRoute("/tv/$id")({
  validateSearch: detailSearch,
  loader: ({ context: { queryClient }, params: { id } }) => {
    if (!isMediaId(id)) return;
    void queryClient.query(MediaCatalog.show({ id, region: "US" })).catch(() => {});
  },
  component: ShowRoute,
});

function ShowRoute() {
  const { id } = Route.useParams();
  return <Tv.UI.Show id={isMediaId(id) ? id : undefined} />;
}

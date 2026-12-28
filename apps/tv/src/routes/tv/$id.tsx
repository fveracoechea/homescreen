import { createFileRoute, useLocation } from "@tanstack/react-router";
import { TvShow } from "../../modules/tv-show/main";
import { MediaApi } from "../../modules/media-api/main";
import { selectDetailPreview } from "../../lib/detail-preview";
import { detailSearch, isMediaId } from "../-detail";

export const Route = createFileRoute("/tv/$id")({
  validateSearch: detailSearch,
  loader: ({ context: { queryClient }, params: { id } }) => {
    if (!isMediaId(id)) return;
    const options = TvShow.queryOptions.detail({ id });
    if (MediaApi.shouldRead({ state: queryClient.getQueryState(options.queryKey) }))
      void queryClient.query(options).catch(() => {});
  },
  component: ShowRoute,
});

function ShowRoute() {
  const { id } = Route.useParams();
  const preview = useLocation({ select: selectDetailPreview });
  return <TvShow.UI.Show key={id} id={isMediaId(id) ? id : undefined} preview={preview} />;
}

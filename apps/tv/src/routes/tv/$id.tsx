import { createFileRoute } from "@tanstack/react-router";
import { Tv } from "../../modules/tv/main";
import { detailSearch, isMediaId } from "../-detail";

export const Route = createFileRoute("/tv/$id")({
  validateSearch: detailSearch,
  component: ShowRoute,
});

function ShowRoute() {
  const { id } = Route.useParams();
  return <Tv.UI.Show id={isMediaId(id) ? id : undefined} />;
}

import { createFileRoute } from "@tanstack/react-router";
import { Discovery } from "../modules/discovery/main";

export const Route = createFileRoute("/")({
  validateSearch: Discovery.categories.search,
  component: HomeRoute,
});

function HomeRoute() {
  const search = Route.useSearch();
  return <Discovery.UI.Home categories={Discovery.categories.resolve(search)} />;
}

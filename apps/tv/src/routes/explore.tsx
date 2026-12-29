import { createFileRoute } from "@tanstack/react-router";
import { Page } from "../components/layout/layout";
import { Discovery } from "../modules/discovery/main";

export const Route = createFileRoute("/explore")({
  validateSearch: Discovery.exploreSearch.schema,
  component: Explore,
});

function Explore() {
  const { resolve, page: selectPage } = Discovery.exploreSearch;
  const filters = Route.useSearch({ select: resolve, structuralSharing: true });
  const page = Route.useSearch({ select: selectPage });
  const navigate = Route.useNavigate();
  return (
    <Page className="min-h-[85vh] pb-12 pt-[var(--space-section)]">
      <Discovery.UI.Explore filters={filters} page={page} navigate={navigate} />
    </Page>
  );
}

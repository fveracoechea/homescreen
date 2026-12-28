import type { ExploreFilters } from "@homescreen/contracts/media/main";
import { createFileRoute } from "@tanstack/react-router";
import { Page } from "../components/layout/layout";
import { Discovery } from "../modules/discovery/main";

export const Route = createFileRoute("/explore")({
  validateSearch: Discovery.exploreSearch.schema,
  component: Explore,
});

function Explore() {
  const { resolve, serialize, page: selectPage } = Discovery.exploreSearch;
  const filters = Route.useSearch({ select: resolve, structuralSharing: true });
  const page = Route.useSearch({ select: selectPage });
  const navigate = Route.useNavigate();

  function change(patch: Partial<ExploreFilters>) {
    navigate({
      replace: true,
      resetScroll: false,
      search: (previous) => serialize({ ...resolve(previous), ...patch }),
    }).catch(() => {});
  }

  function append() {
    navigate({
      replace: true,
      resetScroll: false,
      search: (previous) => ({ ...previous, page: String(page + 1) }),
    }).catch(() => {});
  }

  return (
    <Page className="min-h-[85vh] pt-[var(--space-section)] pb-12">
      <Discovery.UI.ExploreControls filters={filters} change={change} />
      <Discovery.UI.ExploreResults filters={filters} page={page} onRequestPage={append} />
    </Page>
  );
}

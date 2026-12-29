import { createFileRoute } from "@tanstack/react-router";
import { useTransition } from "react";
import { Page } from "../components/layout/layout";
import { Discovery, type ExploreIntent } from "../modules/discovery/main";

export const Route = createFileRoute("/explore")({
  validateSearch: Discovery.exploreSearch.schema,
  component: Explore,
});

function Explore() {
  const { resolve, navigation, page: selectPage } = Discovery.exploreSearch;
  const filters = Route.useSearch({ select: resolve, structuralSharing: true });
  const page = Route.useSearch({ select: selectPage });
  const navigate = Route.useNavigate();
  const [, startTransition] = useTransition();

  function update(intent: ExploreIntent) {
    startTransition(() => navigate(navigation(intent)).catch(() => {}));
  }

  return (
    <Page className="min-h-[85vh] pb-12 pt-[var(--space-section)]">
      <Discovery.UI.ExploreControls
        filters={filters}
        change={(patch) => update({ type: "change-controls", patch })}
      />
      <Discovery.UI.ExploreResults
        filters={filters}
        page={page}
        onRequestPage={() => update({ type: "append-page", page })}
      />
    </Page>
  );
}

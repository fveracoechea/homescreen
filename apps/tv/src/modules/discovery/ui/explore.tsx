import { useTransition } from "react";
import type { ExploreFilters } from "@homescreen/contracts/media/main";
import { exploreSearch, type ExploreIntent } from "../explore-search";
import { Controls } from "./explore-controls";
import { Results } from "./explore-results";

interface ExploreProps {
  filters: ExploreFilters;
  page: number;
  navigate(this: void, options: ReturnType<typeof exploreSearch.navigation>): Promise<void>;
}

export function Explore(props: ExploreProps) {
  const { filters, page, navigate } = props;
  const [, startTransition] = useTransition();

  function update(intent: ExploreIntent) {
    startTransition(() => navigate(exploreSearch.navigation(intent)).catch(() => {}));
  }

  return (
    <>
      <Controls filters={filters} change={(patch) => update({ type: "change-controls", patch })} />
      <Results
        filters={filters}
        page={page}
        onRequestPage={() => update({ type: "append-page", page })}
      />
    </>
  );
}

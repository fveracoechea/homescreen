import { createFileRoute } from "@tanstack/react-router";
import { Effect, Schema } from "effect";
import { useState } from "react";
import { Page } from "../../components/layout/layout";
import { Env } from "../../env";
import { PrototypeSwitcher } from "../../components/prototype-switcher";
import { initial, results, type Title } from "./-explore/catalog";
import { SearchBox, WatchGuide } from "./-explore/controls";
import { VariantA, VariantB, VariantC, VariantD, VariantE } from "./-explore/views";

const keys = ["A", "B", "C", "D", "E"] as const;
const views = {
  A: [VariantA, "Spotlight"],
  B: [VariantB, "Poster wall"],
  C: [VariantC, "Watch guide"],
  D: [VariantD, "Genre shelves"],
  E: [VariantE, "App browser"],
} as const;
const variant = Schema.optional(Schema.Literals(keys)).pipe(
  Schema.catchDecoding(() => Effect.succeedSome(undefined)),
);
export const Route = createFileRoute("/prototype/explore")({
  validateSearch: Schema.toStandardSchemaV1(Schema.Struct({ variant })),
  component: ExplorePrototype,
});

function ExplorePrototype() {
  const { variant: current = "A" } = Route.useSearch();
  const navigate = Route.useNavigate();
  const [filters, setFilters] = useState(initial);
  const [selected, open] = useState<Title>();
  const items = results(filters);
  const [View, label] = views[current];
  function cycle(step: number) {
    const next = keys[(keys.indexOf(current) + step + keys.length) % keys.length];
    navigate({ replace: true, search: { variant: next } }).catch(() => {});
    window.scrollTo(0, 0);
  }

  const browse = {
    items,
    filters,
    open,
    change: (patch: Partial<typeof initial>) => setFilters({ ...filters, ...patch }),
  };
  return (
    <Page className="explore" data-view={current}>
      <div className="explore-head">
        <h1>Explore</h1>
        <output>
          {items.length} {items.length === 1 ? "title" : "titles"}
        </output>
        <button className="reset" onClick={() => setFilters(initial)}>
          Reset
        </button>
        <SearchBox {...browse} />
      </div>
      <View {...browse} />
      {!items.length && (
        <div className="empty">
          <h2>No matches</h2>
          <button className="primary" onClick={() => setFilters(initial)}>
            Show all titles
          </button>
        </div>
      )}
      {selected && <WatchGuide item={selected} close={() => open(undefined)} />}
      {Env.mode === "development" && (
        <PrototypeSwitcher label={`${current} · ${label}`} cycle={cycle} />
      )}
    </Page>
  );
}

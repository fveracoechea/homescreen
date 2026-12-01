import { Section } from "../../../components/section/section";
import { Stack } from "../../../components/layout/layout";
import { Tabs } from "../../../components/tabs/tabs";
import { useCategory } from "../category-state";
import { DeferredRail, LiveRail } from "./live-rail";
const trendingTabs = [
  { value: "today", label: "Today" },
  { value: "week", label: "This week" },
] as const;
const trailerTabs = [
  { value: "popular", label: "Popular" },
  { value: "streaming", label: "Streaming" },
  { value: "tv", label: "On TV" },
  { value: "rent", label: "For rent" },
  { value: "theaters", label: "In theaters" },
] as const;
const popularTabs = [
  { value: "streaming", label: "Streaming" },
  { value: "tv", label: "On TV" },
  { value: "rent", label: "For rent" },
  { value: "theaters", label: "In theaters" },
] as const;

export function Trending() {
  const { value: category, select } = useCategory({
    name: "trending",
    fallback: "today",
    options: trendingTabs,
  });
  return (
    <Section
      className="has-[[data-empty-rail]]:hidden"
      title="Trending"
      headingId="trending-heading"
      actions={
        <Tabs
          id="trending"
          label="Trending period"
          options={trendingTabs}
          value={category}
          onSelect={select}
        />
      }
    >
      <div id="trending-panel" role="tabpanel" aria-labelledby={`trending-tab-${category}`}>
        <LiveRail section="trending" category={category} label="Trending titles" />
      </div>
    </Section>
  );
}

export function TrailerCollection() {
  const { value: category, select: setCategory } = useCategory({
    name: "trailers",
    fallback: "popular",
    options: trailerTabs,
  });
  return (
    <Section
      className="has-[[data-empty-rail]]:hidden"
      title="Latest trailers"
      headingId="trailers-heading"
      actions={
        <Tabs
          id="trailers"
          label="Trailer categories"
          options={trailerTabs}
          value={category}
          onSelect={setCategory}
        />
      }
    >
      <Stack>
        <div id="trailers-panel" role="tabpanel" aria-labelledby={`trailers-tab-${category}`}>
          <Stack>
            <DeferredRail section="trailers" category={category} label="Official trailers" />
          </Stack>
        </div>
      </Stack>
    </Section>
  );
}

export function PopularCollection() {
  const { value: category, select: setCategory } = useCategory({
    name: "popular",
    fallback: "streaming",
    options: popularTabs,
  });
  return (
    <Section
      className="has-[[data-empty-rail]]:hidden"
      title="What's popular"
      headingId="popular-heading"
      actions={
        <Tabs
          id="popular"
          label="Popular categories"
          options={popularTabs}
          value={category}
          onSelect={setCategory}
        />
      }
    >
      <Stack>
        <div id="popular-panel" role="tabpanel" aria-labelledby={`popular-tab-${category}`}>
          <Stack>
            <DeferredRail section="popular" category={category} label="Popular titles" />
          </Stack>
        </div>
      </Stack>
    </Section>
  );
}

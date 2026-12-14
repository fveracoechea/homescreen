import { Section } from "../../../components/section/section";
import { Stack } from "../../../components/layout/layout";
import { Tabs } from "../../../components/tabs/tabs";
import { categories, type HomeCategories } from "../categories";
import { useSelectCategory } from "../category-state";
import { DeferredRail, LiveRail } from "./live-rail";

interface CollectionProps<Section extends keyof HomeCategories> {
  category: HomeCategories[Section];
}

export function Trending(props: CollectionProps<"trending">) {
  const { category } = props;
  const select = useSelectCategory("trending");
  return (
    <Section
      className="has-[[data-empty-rail]]:hidden"
      title="Trending"
      headingId="trending-heading"
      actions={
        <Tabs
          id="trending"
          label="Trending period"
          options={categories.tabs.trending}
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

export function TrailerCollection(props: CollectionProps<"trailers">) {
  const { category } = props;
  const select = useSelectCategory("trailers");
  return (
    <Section
      className="has-[[data-empty-rail]]:hidden"
      title="Latest trailers"
      headingId="trailers-heading"
      actions={
        <Tabs
          id="trailers"
          label="Trailer categories"
          options={categories.tabs.trailers}
          value={category}
          onSelect={select}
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

export function PopularCollection(props: CollectionProps<"popular">) {
  const { category } = props;
  const select = useSelectCategory("popular");
  return (
    <Section
      className="has-[[data-empty-rail]]:hidden"
      title="What's popular"
      headingId="popular-heading"
      actions={
        <Tabs
          id="popular"
          label="Popular categories"
          options={categories.tabs.popular}
          value={category}
          onSelect={select}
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

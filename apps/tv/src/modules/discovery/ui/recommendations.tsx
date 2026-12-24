import { NetworkFailure } from "../../../components/network-failure/network-failure";
import { Stack } from "../../../components/layout/layout";
import { useDiscoveryRecovery } from "../query-options/main";
import type { HomeCategories } from "../categories/main";
import { Trending, TrailerCollection, PopularCollection } from "./collections";

interface RecommendationsProps {
  categories: HomeCategories;
  onSelectCategory: (change: Partial<HomeCategories>) => void;
}

export function Recommendations(props: RecommendationsProps) {
  const { categories, onSelectCategory } = props;
  const recovery = useDiscoveryRecovery();
  return (
    <>
      {recovery.unavailable && (
        <NetworkFailure
          title="Unable to load recommendations"
          onRetry={recovery.retry}
          navId="retry-home"
        />
      )}
      <div hidden={recovery.unavailable}>
        <Stack space="section">
          <Trending
            category={categories.trending}
            onSelect={(trending) => onSelectCategory({ trending })}
          />
          <TrailerCollection
            category={categories.trailers}
            onSelect={(trailers) => onSelectCategory({ trailers })}
          />
          <PopularCollection
            category={categories.popular}
            onSelect={(popular) => onSelectCategory({ popular })}
          />
        </Stack>
      </div>
    </>
  );
}

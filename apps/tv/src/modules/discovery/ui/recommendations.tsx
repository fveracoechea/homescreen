import { Stack } from "../../../components/layout/layout";
import type { HomeCategories } from "../categories/main";
import { Trending, TrailerCollection, PopularCollection } from "./collections";

interface RecommendationsProps {
  categories: HomeCategories;
  onSelectCategory: (change: Partial<HomeCategories>) => void;
}

export function Recommendations(props: RecommendationsProps) {
  const { categories, onSelectCategory } = props;
  return (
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
  );
}

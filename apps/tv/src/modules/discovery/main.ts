import { categories } from "./categories/main";
import { exploreSearch } from "./explore-search";
import { queryOptions } from "./query-options/main";
import * as UI from "./ui/main";

export type { DiscoveryItem, DiscoveryQuery } from "./query-options/main";

export type { CategorySearch, HomeCategories } from "./categories/main";

export type { ExploreIntent } from "./explore-search";

export const Discovery = { UI, categories, exploreSearch, queryOptions };

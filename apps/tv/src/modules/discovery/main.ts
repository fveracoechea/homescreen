import { categories } from "./categories/main";
import { queryOptions } from "./query-options/main";
import * as UI from "./ui/main";

export type { DiscoveryItem, DiscoveryQuery } from "./query-options/main";

export type { CategorySearch, HomeCategories } from "./categories/main";

export const Discovery = { UI, categories, queryOptions };

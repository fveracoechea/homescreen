import { Effect, Schema } from "effect";

const trending = [
  { value: "today", label: "Today" },
  { value: "week", label: "This week" },
] as const;
const popular = [
  { value: "streaming", label: "Streaming" },
  { value: "tv", label: "On TV" },
  { value: "rent", label: "For rent" },
  { value: "theaters", label: "In theaters" },
] as const;
const trailers = [{ value: "popular", label: "Popular" }, ...popular] as const;

interface CategoryTab<Value> {
  value: Value;
}

function optionalCategory<Value extends string>(tabs: readonly CategoryTab<Value>[]) {
  return Schema.optional(Schema.Literals(tabs.map((tab) => tab.value))).pipe(
    Schema.catchDecoding(() => Effect.succeedSome(undefined)),
  );
}

const homeSearch = Schema.Struct({
  trending: optionalCategory(trending),
  trailers: optionalCategory(trailers),
  popular: optionalCategory(popular),
});

export type CategorySearch = typeof homeSearch.Type;

export type HomeCategories = Required<{
  [Section in keyof CategorySearch]: NonNullable<CategorySearch[Section]>;
}>;

export const categories = {
  fields: homeSearch.fields,
  tabs: { trending, trailers, popular },
  search: Schema.toStandardSchemaV1(homeSearch),
  resolve(search: CategorySearch): HomeCategories {
    return {
      trending: search.trending ?? trending[0].value,
      trailers: search.trailers ?? trailers[0].value,
      popular: search.popular ?? popular[0].value,
    };
  },
};

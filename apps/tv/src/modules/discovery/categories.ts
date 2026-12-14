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

function optionalCategory<Value extends string>(tabs: readonly { value: Value }[]) {
  return Schema.optional(Schema.Literals(tabs.map((tab) => tab.value))).pipe(
    Schema.catchDecoding(() => Effect.succeedSome(undefined)),
  );
}

const homeSearch = Schema.Struct({
  trending: optionalCategory(trending),
  trailers: optionalCategory(trailers),
  popular: optionalCategory(popular),
});

export type HomeCategories = Required<{
  [Section in keyof typeof homeSearch.Type]: NonNullable<(typeof homeSearch.Type)[Section]>;
}>;

export const categories = {
  tabs: { trending, trailers, popular },
  search: Schema.toStandardSchemaV1(homeSearch),
  resolve(search: typeof homeSearch.Type): HomeCategories {
    return {
      trending: search.trending ?? trending[0].value,
      trailers: search.trailers ?? trailers[0].value,
      popular: search.popular ?? popular[0].value,
    };
  },
};

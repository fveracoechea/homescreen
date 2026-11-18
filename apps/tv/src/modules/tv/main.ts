import type { MediaApi } from "../media-api/main";
import { QueryOptions } from "./query-options/main";
import { title } from "./title";
import { Details } from "./ui/details";
import { Show } from "./ui/show";
import { offline } from "./offline";

interface TvConfiguration {
  api: ReturnType<typeof MediaApi.create>;
}

function create(input: TvConfiguration) {
  const { api } = input;
  return { $: QueryOptions.create(api) };
}

export type TvSource = ReturnType<typeof create>;
export const Tv = {
  create,
  offline,
  $: QueryOptions.create(),
  selectors: { title },
  UI: { Details, Show },
};

import type { MediaApi } from "../media-api/main";
import { QueryOptions } from "./query-options/main";
import { title } from "./title";
import { Details } from "./ui/details";

interface MovieConfiguration {
  api: ReturnType<typeof MediaApi.create>;
}

function create(input: MovieConfiguration) {
  const { api } = input;
  return { $: QueryOptions.create(api) };
}

export type MovieSource = ReturnType<typeof create>;
export const Movie = { create, $: QueryOptions.create(), selectors: { title }, UI: { Details } };

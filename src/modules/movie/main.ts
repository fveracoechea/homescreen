import type { MediaApi } from "../media-api/main";
import { QueryOptions } from "./query-options/main";
import { title } from "./title";
import { Details } from "./ui/details";
import { favoriteTitles } from "./favorite-titles";
import { Favorites } from "./ui/favorites";

interface MovieConfiguration {
  api: ReturnType<typeof MediaApi.create>;
}

function create(input: MovieConfiguration) {
  const { api } = input;
  const options = QueryOptions.create(api);
  return {
    $: { details: options.details, favorites: options.favorites },
    session: api.session,
    dispose: () => options.lifecycle.dispose(),
  };
}

export type MovieSource = ReturnType<typeof create>;
const unconfigured = QueryOptions.create();
export const Movie = {
  create,
  $: { details: unconfigured.details, favorites: unconfigured.favorites },
  selectors: { title, favoriteTitles },
  UI: { Details, Favorites },
};

import type { MediaApi } from "../media-api/main";
import { QueryOptions } from "./query-options/main";
import { title } from "./title";
import { Details } from "./ui/details";
import { favoriteTitles } from "./favorite-titles";
import { Favorites } from "./ui/favorites";
import { catalogTitles } from "./catalog-titles";
import { rating } from "./rating";
import { offline } from "./offline";
import { Film } from "./ui/film";

interface MovieConfiguration {
  api: ReturnType<typeof MediaApi.create>;
}

function create(input: MovieConfiguration) {
  const { api } = input;
  const options = QueryOptions.create(api);
  return {
    $: {
      details: options.details,
      favorites: options.favorites,
      discover: options.discover,
      search: options.search,
    },
    session: api.session,
    ...rating(api),
    dispose: () => options.lifecycle.dispose(),
  };
}

export type MovieSource = ReturnType<typeof create>;
const unconfigured = QueryOptions.create();
export const Movie = {
  offline,
  create,
  ...rating(),
  $: {
    details: unconfigured.details,
    favorites: unconfigured.favorites,
    discover: unconfigured.discover,
    search: unconfigured.search,
  },
  selectors: { title, favoriteTitles, catalogTitles },
  UI: { Details, Favorites, Film },
};

import type { MediaApi } from "../media-api/main";
import { QueryOptions } from "./query-options/main";
import { username } from "./username";
import { Details } from "./ui/details";

interface AccountConfiguration {
  api: ReturnType<typeof MediaApi.create>;
}

function create(input: AccountConfiguration) {
  const { api } = input;
  const options = QueryOptions.create(api);
  return {
    $: { details: options.details, recommendations: options.recommendations },
    addFavorite: options.addFavorite,
    session: api.session,
    dispose: () => options.lifecycle.dispose(),
  };
}

export type AccountSource = ReturnType<typeof create>;
const unconfigured = QueryOptions.create();
export const Account = {
  create,
  $: { details: unconfigured.details, recommendations: unconfigured.recommendations },
  addFavorite: unconfigured.addFavorite,
  selectors: { username },
  UI: { Details },
};

import type { MediaApi } from "../media-api/main";
import { QueryOptions } from "./query-options/main";
import { titles } from "./titles";
import { Editor } from "./ui/editor";

interface ListsConfiguration {
  api: ReturnType<typeof MediaApi.create>;
}
function create(input: ListsConfiguration) {
  const { api } = input;
  const options = QueryOptions.create(api);
  return {
    $: { details: options.details },
    addItems: options.addItems,
    clear: options.clear,
    updateItems: options.updateItems,
    session: api.session,
    dispose: () => options.lifecycle.dispose(),
  };
}
export type ListsSource = ReturnType<typeof create>;
const unconfigured = QueryOptions.create();
export const Lists = {
  create,
  $: { details: unconfigured.details },
  addItems: unconfigured.addItems,
  clear: unconfigured.clear,
  updateItems: unconfigured.updateItems,
  selectors: { titles },
  UI: { Editor },
};

import { mutationOptions, queryOptions, type QueryClient } from "@tanstack/preact-query";
import type { MediaApi, ListDetails, ListId, ListQuery, AddListItems } from "../../media-api/main";
import { Actions } from "./actions";

type Api = ReturnType<typeof MediaApi.create>;
interface DetailsInput<Selected> {
  id: ListId;
  page?: ListQuery["page"];
  language?: ListQuery["language"];
  select?: (data: ListDetails) => Selected;
}
interface AddItemsInput {
  id: ListId;
}

function create(api?: Api) {
  const clients = new Set<QueryClient>();
  let scope = api?.session.getSnapshot() ?? "unconfigured";
  function clearScope() {
    for (const client of clients) {
      const filters = { queryKey: ["media", "v4", "list-details", scope] };
      client.cancelQueries(filters).catch(() => {});
      client.removeQueries(filters);
    }
    scope = api?.session.getSnapshot() ?? "unconfigured";
  }
  const unsubscribe = api?.session.subscribe(clearScope);
  const actions = Actions.create(api, () => scope);
  function read(
    id: ListId,
    query: ListQuery,
    currentScope: string,
    signal: AbortSignal,
    client: QueryClient,
  ) {
    if (!api) throw new Error("Lists data source is unconfigured");
    clients.add(client);
    return api.listDetails({ id, query, scope: currentScope, signal });
  }
  function details<Selected = ListDetails>(input: DetailsInput<Selected>) {
    const { id, page, language, select } = input;
    const query = api?.normalizeList({ page, language }) ?? {
      page: page ?? 1,
      language: language ?? "en-US",
    };
    const currentScope = scope;
    return queryOptions({
      queryKey: ["media", "v4", "list-details", currentScope, id, query],
      queryFn: ({ signal, client }) => read(id, query, currentScope, signal, client),
      staleTime: 60_000,
      retry: false,
      refetchOnMount: false,
      refetchOnWindowFocus: false,
      refetchOnReconnect: false,
      ...(select ? { select } : {}),
    });
  }
  function addItems(input: AddItemsInput) {
    const { id } = input;
    const currentScope = scope;
    return mutationOptions({
      mutationFn: async (body: AddListItems) => {
        if (!api) throw new Error("Lists data source is unconfigured");
        if (!body?.items?.length) throw new Error("Choose items to add");
        if (body.items.some((item) => item.media_id === undefined || item.media_type === undefined))
          throw new Error("Choose an identifier and media type for each item");
        const result = await api.addListItems({ id, body, scope: currentScope });
        if (
          result.success !== true ||
          !body.items.every(
            (item) =>
              item.media_id !== undefined &&
              item.media_type !== undefined &&
              result.results?.some(
                (added) =>
                  added.media_id === item.media_id &&
                  added.media_type === item.media_type &&
                  added.success === true,
              ),
          )
        )
          throw new Error("List update was not confirmed");
        return result;
      },
      retry: false,
      onSuccess: (_data, _body, _result, { client }) => {
        if (api?.session.getSnapshot() !== currentScope) return;
        client
          .invalidateQueries({ queryKey: ["media", "v4", "list-details", currentScope, id] })
          .catch(() => {});
      },
    });
  }
  return {
    details,
    addItems,
    clear: actions.clear,
    updateItems: actions.updateItems,
    lifecycle: {
      dispose() {
        clearScope();
        unsubscribe?.();
        clients.clear();
      },
    },
  };
}
export const QueryOptions = { create };

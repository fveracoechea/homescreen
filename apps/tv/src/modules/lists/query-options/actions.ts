import { mutationOptions, type QueryClient } from "@tanstack/preact-query";
import type { MediaApi, ListId, UpdateListItems } from "../../media-api/main";

type Api = ReturnType<typeof MediaApi.create>;
interface ListInput {
  id: ListId;
}

function create(api: Api | undefined, getScope: () => string) {
  function refresh(client: QueryClient, scope: string, id: ListId) {
    if (api?.session.getSnapshot() !== scope) return;
    client
      .invalidateQueries({ queryKey: ["media", "v4", "list-details", scope, id] })
      .catch(() => {});
  }
  function clear(input: ListInput) {
    const { id } = input;
    const scope = getScope();
    return mutationOptions({
      mutationFn: async () => {
        if (!api) throw new Error("Lists data source is unconfigured");
        const result = await api.clearList({ id, scope });
        if (
          result.success !== true ||
          result.id !== id ||
          result.items_deleted === undefined ||
          result.items_deleted < 0
        )
          throw new Error("List clear was not confirmed");
        return result;
      },
      retry: false,
      onSuccess: (_data, _body, _result, { client }) => refresh(client, scope, id),
    });
  }
  function updateItems(input: ListInput) {
    const { id } = input;
    const scope = getScope();
    return mutationOptions({
      mutationFn: async (body: UpdateListItems) => {
        if (!api) throw new Error("Lists data source is unconfigured");
        if (!body?.items?.length) throw new Error("Choose items to update");
        if (
          body.items.some(
            (item) =>
              !Number.isSafeInteger(item.media_id) ||
              (item.media_id ?? 0) <= 0 ||
              !["movie", "tv"].includes(item.media_type ?? "") ||
              typeof item.comment !== "string",
          )
        )
          throw new Error("Choose an identifier, media type and comment for each item");
        const result = await api.updateListItems({ id, body, scope });
        const confirmed = new Set(
          (result.results ?? [])
            .filter((item) => item.success === true)
            .map((item) => JSON.stringify([item.media_type, item.media_id])),
        );
        if (
          result.success !== true ||
          !body.items.every((item) =>
            confirmed.has(JSON.stringify([item.media_type, item.media_id])),
          )
        )
          throw new Error("List update was not confirmed");
        return result;
      },
      retry: false,
      onSuccess: (_data, _body, _result, { client }) => refresh(client, scope, id),
    });
  }
  return { clear, updateItems };
}
export const Actions = { create };

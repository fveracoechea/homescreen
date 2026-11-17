import { mutationOptions, queryOptions, type QueryClient } from "@tanstack/preact-query";
import type {
  MediaApi,
  AccountDetails,
  AddFavorite,
  AccountRecommendations,
  RecommendationsQuery,
} from "../../media-api/main";

type Api = ReturnType<typeof MediaApi.create>;
interface DetailsInput<Selected> {
  select?: (data: AccountDetails) => Selected;
}
interface RecommendationsInput<Selected> extends RecommendationsQuery {
  select?: (data: AccountRecommendations) => Selected;
}

function create(api?: Api) {
  const clients = new Set<QueryClient>();
  let scope = api?.session.getSnapshot() ?? "unconfigured";
  function clearScope() {
    for (const client of clients) {
      const filters = { queryKey: ["media", "v3", "account-details", scope] };
      client.cancelQueries(filters).catch(() => {});
      client.removeQueries(filters);
      const recommendations = { queryKey: ["media", "v4", "account-movie-recommendations", scope] };
      client.cancelQueries(recommendations).catch(() => {});
      client.removeQueries(recommendations);
    }
    scope = api?.session.getSnapshot() ?? "unconfigured";
  }
  const unsubscribe = api?.session.subscribe(clearScope);
  function read(currentScope: string, signal: AbortSignal, client: QueryClient) {
    if (!api) throw new Error("Account data source is unconfigured");
    clients.add(client);
    return api.accountDetails({ scope: currentScope, signal });
  }
  function details<Selected = AccountDetails>(input: DetailsInput<Selected>) {
    const { select } = input;
    const currentScope = scope;
    return queryOptions({
      queryKey: ["media", "v3", "account-details", currentScope],
      queryFn: ({ signal, client }) => read(currentScope, signal, client),
      staleTime: 60_000,
      retry: false,
      refetchOnMount: false,
      refetchOnWindowFocus: false,
      refetchOnReconnect: false,
      ...(select ? { select } : {}),
    });
  }
  function addFavorite(input: Pick<NonNullable<AddFavorite>, "media_id" | "media_type">) {
    const { media_id, media_type } = input;
    const currentScope = scope;
    return mutationOptions({
      mutationFn: async (body: Pick<NonNullable<AddFavorite>, "favorite">) => {
        if (!api) throw new Error("Account data source is unconfigured");
        if (
          !body ||
          !Number.isInteger(media_id) ||
          (media_id ?? 0) <= 0 ||
          !["movie", "tv"].includes(media_type ?? "") ||
          typeof body.favorite !== "boolean"
        )
          throw new Error("Choose a movie or TV identifier and favorite value");
        const result = await api.addAccountFavorite({
          body: { ...body, media_id, media_type },
          scope: currentScope,
        });
        if (![1, 12, 13].includes(result.status_code ?? 0))
          throw new Error("Favorite update was not confirmed");
        return result;
      },
      retry: false,
      onSuccess: (_data, _body, _result, { client }) => {
        if (api?.session.getSnapshot() !== currentScope) return;
        client
          .invalidateQueries({ queryKey: ["media", "v4", "account-favorite-movies", currentScope] })
          .catch(() => {});
      },
    });
  }
  function recommendations<Selected = AccountRecommendations>(
    input: RecommendationsInput<Selected>,
  ) {
    const { page, language, select } = input;
    const query = api?.normalizeRecommendations({ page, language }) ?? {
      page: page ?? 1,
      language: language ?? "en-US",
    };
    const currentScope = scope;
    return queryOptions({
      queryKey: ["media", "v4", "account-movie-recommendations", currentScope, query],
      queryFn: ({ signal, client }) => readRecommendations(currentScope, query, signal, client),
      staleTime: 60_000,
      retry: false,
      refetchOnMount: false,
      refetchOnWindowFocus: false,
      refetchOnReconnect: false,
      ...(select ? { select } : {}),
    });
  }
  function readRecommendations(
    currentScope: string,
    query: RecommendationsQuery,
    signal: AbortSignal,
    client: QueryClient,
  ) {
    if (!api) throw new Error("Account data source is unconfigured");
    clients.add(client);
    return api.accountRecommendations({ scope: currentScope, query, signal });
  }
  return {
    details,
    recommendations,
    addFavorite,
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

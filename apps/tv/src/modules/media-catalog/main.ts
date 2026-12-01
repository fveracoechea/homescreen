import { hc, type InferRequestType, type InferResponseType } from "hono/client";
import type { MediaAppType } from "@homescreen/server/rpc";
import { useQuery, queryOptions, useQueryClient, type QueryState } from "@tanstack/react-query";
import { useCallback, useSyncExternalStore } from "react";
import { Effect } from "effect";
import { MediaUnavailable } from "@homescreen/contracts/media/main";
import type { ShowOutput } from "@homescreen/contracts/media/main";
import { MediaApi } from "../media-api/main";
import { runtime } from "../../runtime";
import { Env } from "../../env";

function client() {
  return hc<MediaAppType>(Env.apiUrl || location.origin);
}

type Client = ReturnType<typeof client>;
type CatalogData = InferResponseType<Client["media"]["catalog"]["$get"], 200>;
export type LiveFilmDetails = InferResponseType<Client["media"]["movies"][":id"]["$get"], 200>;

export type LiveShowDetails = typeof ShowOutput.Type;

export type LiveMovieCard = CatalogData["items"][number];

export type DiscoveryItem = InferResponseType<
  Client["media"]["discovery"]["$get"],
  200
>["items"][number];

type DiscoveryRequest = InferRequestType<Client["media"]["discovery"]["$get"]>["query"];
export type DiscoveryQuery = Omit<DiscoveryRequest, "region"> & {
  region?: DiscoveryRequest["region"];
};

interface CatalogInput<Selected = CatalogData> {
  category: InferRequestType<Client["media"]["catalog"]["$get"]>["query"]["category"];
  select?: (data: CatalogData) => Selected;
}
interface FilmInput<Selected = LiveFilmDetails> {
  id?: string | undefined;
  region?: InferRequestType<Client["media"]["movies"][":id"]["$get"]>["query"]["region"];
  select?: (data: LiveFilmDetails) => Selected;
}
interface ShowInput {
  id?: string | undefined;
  region: LiveShowDetails["region"] | undefined;
}

interface MediaReadState {
  state: Pick<QueryState, "status" | "fetchStatus">;
}

const liveReadOptions = {
  networkMode: "always",
  staleTime: 120000,
  retry: false,
  refetchOnReconnect: ({ state }: MediaReadState) => state.status === "error",
  refetchInterval: ({ state }: MediaReadState) =>
    state.status === "error" && state.fetchStatus === "idle" ? 30000 : false,
} as const;

const discoveryKey = ["live-media", "discovery"] as const;

function catalog<Selected = CatalogData>(input: CatalogInput<Selected>) {
  const { select, category } = input;
  const query = { category };
  return queryOptions({
    queryKey: ["live-media", "catalog", query],
    queryFn: async ({ signal }) => {
      const response = await client().media.catalog.$get({ query }, { init: { signal } });
      if (!response.ok) throw new Error("Movie data is unavailable");
      return response.json();
    },
    ...liveReadOptions,
    ...(select ? { select } : {}),
  });
}

function film<Selected = LiveFilmDetails>(input: FilmInput<Selected>) {
  const { id, region = "US", select } = input;
  return queryOptions({
    queryKey: ["live-media", "film", id, region],
    queryFn: async ({ signal }) => {
      if (!id) throw new Error("Choose a film");
      const response = await client().media.movies[":id"].$get(
        { param: { id }, query: { region } },
        { init: { signal } },
      );
      if (!response.ok) throw new Error("Movie data is unavailable");
      return response.json();
    },
    ...liveReadOptions,
    ...(select ? { select } : {}),
  });
}

function discovery(input: DiscoveryQuery) {
  const query = { ...input, region: input.region ?? "US" };
  return queryOptions({
    queryKey: [...discoveryKey, query],
    queryFn: async ({ signal }) => {
      if (query.section === "trending" && query.category === "today") {
        return runtime.runPromise(
          Effect.gen(function* () {
            const api = yield* MediaApi;
            return yield* api.TrendingToday({ region: query.region });
          }).pipe(
            Effect.catchTag("RpcClientError", () => new MediaUnavailable()),
            Effect.catchDefect(() => new MediaUnavailable()),
          ),
          { signal },
        );
      }
      const response = await client().media.discovery.$get({ query }, { init: { signal } });
      if (!response.ok) throw new Error("Movie data is unavailable");
      return response.json();
    },
    ...liveReadOptions,
  });
}

function show(input: ShowInput) {
  const { id, region } = input;
  return queryOptions({
    queryKey: ["live-media", "show", id, region],
    queryFn: async ({ signal }) => {
      if (!id) throw new Error("Choose a TV show");
      if (!/^[1-9]\d{0,8}$/.test(id)) throw new MediaUnavailable();
      return runtime.runPromise(
        Effect.gen(function* () {
          const api = yield* MediaApi;
          return yield* api.Show({ id: Number(id), ...(region === undefined ? {} : { region }) });
        }).pipe(
          Effect.catchTag("RpcClientError", () => new MediaUnavailable()),
          Effect.catchDefect(() => new MediaUnavailable()),
        ),
        { signal },
      );
    },
    ...liveReadOptions,
  });
}

export const MediaCatalog = {
  catalog,
  film,
  discovery,
  show,
  useDiscoveryRecovery() {
    const queryClient = useQueryClient();
    const cache = queryClient.getQueryCache();
    const subscribe = useCallback((notify: () => void) => cache.subscribe(notify), [cache]);
    const getSnapshot = useCallback(
      () =>
        cache
          .findAll({ queryKey: discoveryKey, type: "active" })
          .some((query) => query.state.status === "error"),
      [cache],
    );
    const unavailable = useSyncExternalStore(subscribe, getSnapshot);
    return {
      unavailable,
      retry() {
        queryClient
          .resetQueries({
            queryKey: discoveryKey,
            predicate: (query) => query.state.status === "error",
          })
          .catch(() => {});
      },
    };
  },
  useShow(input: ShowInput) {
    return useQuery(show(input));
  },
  useCatalog<Selected = CatalogData>(input: CatalogInput<Selected>) {
    return useQuery(catalog(input));
  },
  useFilm<Selected = LiveFilmDetails>(input: FilmInput<Selected>) {
    return useQuery(film(input));
  },
  useDiscovery(input: DiscoveryQuery) {
    return useQuery(discovery(input));
  },
};

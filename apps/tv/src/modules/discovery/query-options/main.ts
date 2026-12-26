import { queryOptions as tanstackQueryOptions, useQueryClient } from "@tanstack/react-query";
import { useCallback, useSyncExternalStore } from "react";
import { Effect } from "effect";
import type {
  DiscoveryInput,
  ExploreInput,
  DiscoveryItem as DiscoveryItemSchema,
  TrendingTodayInput,
} from "@homescreen/contracts/media/main";
import { runtime } from "../../../runtime";
import { MediaApi, MediaApiService } from "../../media-api/main";

export type DiscoveryItem = typeof DiscoveryItemSchema.Type;

type TodayRegion = typeof TrendingTodayInput.Type;
interface TodayDiscoveryQuery extends TodayRegion {
  section: "trending";
  category: "today";
}

export type DiscoveryQuery = typeof DiscoveryInput.Type | TodayDiscoveryQuery;

const discoveryKey = ["live-media", "discovery"] as const;

function rail(input: DiscoveryQuery) {
  const query = { ...input, region: input.region ?? "US" };
  return tanstackQueryOptions({
    queryKey: [...discoveryKey, query],
    queryFn: ({ signal }) =>
      runtime.runPromise(
        MediaApi.readForQuery(
          Effect.gen(function* () {
            const api = yield* MediaApiService;
            return yield* query.section === "trending" && query.category === "today"
              ? api.TrendingToday({ region: query.region })
              : api.Discovery(query);
          }),
        ),
        { signal },
      ),
    networkMode: "always",
    staleTime: 120000,
    retry: false,
    enabled: MediaApi.shouldRead,
    refetchOnReconnect: MediaApi.canRecover,
    refetchInterval: (read) =>
      MediaApi.canRecover(read) && read.state.fetchStatus === "idle" ? 30000 : false,
  });
}

function explore(input: typeof ExploreInput.Type) {
  return tanstackQueryOptions({
    queryKey: ["live-media", "explore", input],
    queryFn: ({ signal }) =>
      runtime.runPromise(
        MediaApi.readForQuery(
          Effect.gen(function* () {
            if (input.query && input.page === 1) yield* Effect.sleep("250 millis");
            const api = yield* MediaApiService;
            return yield* api.Explore(input);
          }),
        ),
        { signal },
      ),
    staleTime: 120000,
    networkMode: "always",
    retry: false,
    refetchOnWindowFocus: false,
  });
}

export const queryOptions = { rail, explore };

export function useDiscoveryRecovery() {
  const queryClient = useQueryClient();
  const cache = queryClient.getQueryCache();
  const subscribe = useCallback((notify: () => void) => cache.subscribe(notify), [cache]);
  const getSnapshot = useCallback(
    () =>
      cache
        .findAll({ queryKey: discoveryKey })
        .some((query) => query.getObserversCount() > 0 && query.state.status === "error"),
    [cache],
  );
  const unavailable = useSyncExternalStore(subscribe, getSnapshot);
  return {
    unavailable,
    retry: () => {
      queryClient
        .resetQueries({
          queryKey: discoveryKey,
          predicate: (query) => query.state.status === "error",
        })
        .catch(() => {});
    },
  };
}

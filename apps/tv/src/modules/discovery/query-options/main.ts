import { queryOptions as tanstackQueryOptions, useQueryClient } from "@tanstack/react-query";
import { useCallback, useSyncExternalStore } from "react";
import { Effect } from "effect";
import {
  MediaUnavailable,
  type DiscoveryInput,
  type DiscoveryItem as DiscoveryItemSchema,
  type TrendingTodayInput,
} from "@homescreen/contracts/media/main";
import { QueryPolicy } from "../../../lib/query-policy";
import { runtime } from "../../../runtime";
import { MediaApiService } from "../../media-api/main";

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
        Effect.gen(function* () {
          const api = yield* MediaApiService;
          return yield* query.section === "trending" && query.category === "today"
            ? api.TrendingToday({ region: query.region })
            : api.Discovery(query);
        }).pipe(
          Effect.catchTag("RpcClientError", () => new MediaUnavailable()),
          Effect.catchDefect(() => new MediaUnavailable()),
        ),
        { signal },
      ),
    ...QueryPolicy.liveRead,
  });
}

export const queryOptions = { rail };

export function useDiscoveryRecovery() {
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

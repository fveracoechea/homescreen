import { type ReactNode, useEffect, useState } from "react";
import { QueryClient, QueryClientProvider, useQueries } from "@tanstack/react-query";
import { queryOptions, type TvAdapter } from "../query-options/main";
import { PinnedApps } from "../pinned-apps/main";
export function useAppChecks(adapter: TvAdapter, appIds: readonly string[]) {
  const checks = useQueries({
    queries: appIds.map((appId) => ({
      ...queryOptions.check({ adapter, appId }),
      staleTime: 0,
    })),
  });
  const mainIds = new Set(appIds);
  const alternateIds = new Set(
    appIds.flatMap(
      (appId) => PinnedApps.lookup(appId)?.targets.map((target) => target.appId) ?? [],
    ),
  );
  useQueries({
    queries: [...alternateIds]
      .filter((appId) => !mainIds.has(appId))
      .map((appId) => queryOptions.check({ adapter, appId })),
  });
  return new Map(appIds.map((appId, index) => [appId, checks[index]]));
}

interface ChecksProps {
  adapter: TvAdapter;
  children: ReactNode;
}

export function Checks(props: ChecksProps) {
  const { adapter, children } = props;
  const [client] = useState(() => new QueryClient());
  useEffect(
    function refreshOnForeground() {
      const host = document;
      const queryKey = queryOptions.scopeKey(adapter);
      let hidden = host.hidden;
      function onVisibility() {
        const wasHidden = hidden;
        hidden = host.hidden;
        if (hidden) client.cancelQueries({ queryKey }).catch(() => {});
        else if (wasHidden) client.invalidateQueries({ queryKey }).catch(() => {});
      }

      host.addEventListener("visibilitychange", onVisibility);
      return () => host.removeEventListener("visibilitychange", onVisibility);
    },
    [adapter, client],
  );
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

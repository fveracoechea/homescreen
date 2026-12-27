import { type ReactNode, useEffect, useState } from "react";
import {
  QueryClient,
  QueryClientProvider,
  useQuery,
  useQueries,
  type UseQueryResult,
} from "@tanstack/react-query";
import { queryOptions, type TvAdapter } from "../query-options/main";
import { PinnedApps } from "../pinned-apps/main";
import type { Favorite } from "../schemas";

export function useAppCheck(adapter: TvAdapter, app: Favorite, enabled: boolean) {
  const catalog = PinnedApps.lookup(app.appId);
  const check = useQuery({
    ...queryOptions.check({ adapter, appId: app.appId, enabled }),
    staleTime: 0,
  });
  useQueries({
    queries: (enabled ? (catalog?.targets ?? []) : [])
      .filter((target) => target.appId !== app.appId)
      .map((target) => queryOptions.check({ adapter, appId: target.appId })),
  });
  return check;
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

interface InstallationLabelInput {
  adapter: TvAdapter;
  check: UseQueryResult<"installed" | "missing"> | undefined;
}

export function installationLabel(input: InstallationLabelInput): string {
  const { adapter, check } = input;
  if (adapter.kind === "unsupported") return "Installation not checked";
  if (check?.isFetching) return "Checking installation";
  if (!check?.isSuccess) return "Installation unknown";
  if (check.data === "missing") return "Not installed";
  return adapter.kind === "demo" ? "Simulated installation" : "Installed";
}

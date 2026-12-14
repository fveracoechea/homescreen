import { type ReactNode, useEffect, useState } from "react";
import {
  QueryClient,
  QueryClientProvider,
  queryOptions,
  useQuery,
  useQueries,
  type UseQueryResult,
} from "@tanstack/react-query";
import { Effect } from "effect";
import { runtime } from "../../runtime";
import { TvHost } from "../tv-host/main";
import type { TvAdapter } from "./host";
import { catalogByTarget } from "./catalog";
import type { Favorite } from "./policy";

const scopes = new WeakMap<TvAdapter, number>();
let nextScope = 0;

export function scopeFor(adapter: TvAdapter): number {
  let scope = scopes.get(adapter);
  if (scope === undefined) {
    scope = nextScope++;
    scopes.set(adapter, scope);
  }
  return scope;
}

export function checkOptions(adapter: TvAdapter, appId: string) {
  return queryOptions({
    queryKey: ["launcher", adapter.scope, scopeFor(adapter), appId],
    queryFn: async ({ signal }) => {
      if (adapter.check) return adapter.check({ appId, signal });
      return runtime.runPromise(
        Effect.gen(function* () {
          const host = yield* TvHost;
          return yield* host.check(appId);
        }),
        { signal },
      );
    },
    enabled: adapter.kind !== "unsupported",
    networkMode: "always",
    retry: false,
    staleTime: Infinity,
    gcTime: 0,
    refetchOnMount: "always",
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
}

export function useAppCheck(adapter: TvAdapter, app: Favorite) {
  const catalog = catalogByTarget.get(app.appId);
  const check = useQuery(checkOptions(adapter, app.appId));
  useQueries({
    queries: (catalog?.targets ?? [])
      .filter((target) => target.appId !== app.appId)
      .map((target) => checkOptions(adapter, target.appId)),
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
      const queryKey = ["launcher", adapter.scope, scopeFor(adapter)];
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

export function installationLabel(input: {
  adapter: TvAdapter;
  check: UseQueryResult<"installed" | "missing"> | undefined;
}): string {
  const { adapter, check } = input;
  if (adapter.kind === "unsupported") return "Installation not checked";
  if (check?.isFetching) return "Checking installation";
  if (!check?.isSuccess) return "Installation unknown";
  if (check.data === "missing") return "Not installed";
  return adapter.kind === "demo" ? "Simulated installation" : "Installed";
}

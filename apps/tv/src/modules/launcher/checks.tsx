import { type ReactNode, useEffect, useState } from "react";
import {
  QueryClient,
  QueryClientProvider,
  queryOptions,
  useQuery,
  useQueries,
  type UseQueryResult,
} from "@tanstack/react-query";
import { Effect, Match } from "effect";
import { runtime } from "../../runtime";
import { TvHost, TvHostError } from "../tv-host/main";
import type { TvAdapter } from "./adapter";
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

export function checkErrorMessage(error: Error) {
  if (!(error instanceof TvHostError)) return error.message;
  return Match.value(error.reason).pipe(
    Match.when("AppNotFound", () => "The app was not found. Retry the installation check."),
    Match.when("AppLocked", () => "The app is locked. Unlock it in TV settings, then try again."),
    Match.when("SecurityRestricted", () => "TV security restrictions prevented this request."),
    Match.when("UnsupportedAppType", () => "This app type cannot be launched."),
    Match.when("RequestDenied", () => "The TV request failed or permission was denied. Try again."),
    Match.when("InvalidResponse", () => "Invalid TV response. Try again."),
    Match.when("InvalidInstallationStatus", () => "Invalid installation response. Try again."),
    Match.when("BridgeFailed", () => "TV integration failed. Try again."),
    Match.when("TimedOut", () => "TV request timed out. Try again."),
    Match.when("DemoCheckFailed", () => "Simulated check failure. Installation is unknown."),
    Match.when("UnsupportedHost", () => "This runtime does not support webOS app launches."),
    Match.exhaustive,
  );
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

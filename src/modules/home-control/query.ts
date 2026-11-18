import { queryOptions, type QueryClient } from "@tanstack/preact-query";
import { StatusClient } from "./client";

let sequence = 0;
const scopes = new WeakMap<QueryClient, { dispose: () => void }>();

export function createScope(client: QueryClient, configuration: unknown) {
  scopes.get(client)?.dispose();
  const http = StatusClient.configure(configuration);
  // Stryker disable next-line UpdateOperator: Either counter direction generates unique scopes.
  const id = ++sequence;
  // Stryker disable next-line StringLiteral: The private namespace spelling does not change scope uniqueness.
  const key = ["home-control", id];
  let disposed = false;
  function read(signal?: AbortSignal) {
    if (disposed) return Promise.reject(new Error("Status scope ended"));
    return http({
      route: "@get/status/:key",
      options: {
        params: { key: "primary" },
        query: {},
        ...(signal ? { signal } : {}),
      },
    });
  }
  const options = queryOptions({
    queryKey: key,
    queryFn: ({ signal }) => read(signal),
    staleTime: 30000,
    retry: false,
    // A visible arriving observer must reconcile a prefetch cancelled by the departing observer.
    enabled: (query) => document.visibilityState !== "hidden" && query.state.status !== "error",
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    // Stryker disable next-line StringLiteral: Query treats an invalid empty mode as non-online too; the offline wire test verifies the supported always policy.
    networkMode: "always",
  });
  function cancel() {
    return client.cancelQueries({ queryKey: key });
  }
  function prefetch(url: string, visible = true) {
    if (disposed) return Promise.resolve();
    if (url.split("?")[0] !== "/settings" || !visible) return cancel();
    if (client.getQueryState(key)?.status === "error") return Promise.resolve();
    return client.query(options).then(
      () => {},
      () => {},
    );
  }
  function dispose() {
    disposed = true;
    client.removeQueries({ queryKey: key });
  }
  const scope = { read, options, prefetch, cancel, dispose };
  scopes.set(client, scope);
  return scope;
}

export type StatusScope = ReturnType<typeof createScope>;

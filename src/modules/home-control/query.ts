import { queryOptions, type QueryClient } from "@tanstack/preact-query";
import { createClient } from "./client";

let sequence = 0;
const scopes = new WeakMap<QueryClient, { dispose: () => void }>();

export function createScope(client: QueryClient, configuration: unknown) {
  scopes.get(client)?.dispose();
  const http = createClient(configuration);
  // Stryker disable next-line StringLiteral,UpdateOperator: The private namespace spelling and counter direction do not change scope uniqueness.
  const key = ["home-control", ++sequence];
  let disposed = false;
  function read(signal?: AbortSignal) {
    if (disposed) return Promise.reject(new Error("Status scope ended"));
    return http("@get/status/:key", {
      params: { key: "primary" },
      query: {},
      ...(signal ? { signal } : {}),
    });
  }
  const options = queryOptions({
    queryKey: key,
    queryFn: ({ signal }) => read(signal),
    staleTime: 30000,
    retry: false,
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
    cancel().catch(() => {});
    client.removeQueries({ queryKey: key });
  }
  const scope = { read, options, prefetch, cancel, dispose };
  scopes.set(client, scope);
  return scope;
}

export type StatusScope = ReturnType<typeof createScope>;

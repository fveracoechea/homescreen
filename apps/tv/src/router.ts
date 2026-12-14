import type { ParsedHistoryState, RouterHistory } from "@tanstack/history";
import type { QueryClient } from "@tanstack/react-query";
import { createRouter } from "@tanstack/react-router";
import { routeTree } from "./routeTree.gen";

export function createTvRouter(queryClient: QueryClient, history: RouterHistory) {
  let traversalKey: string | undefined;
  // Record traversal before the Router subscriber commits the new screen.
  history.subscribe(({ action, location }) => {
    traversalKey =
      action.type === "BACK" || action.type === "FORWARD" || action.type === "GO"
        ? location.state.__TSR_key
        : undefined;
  });
  return createRouter({
    routeTree,
    history,
    defaultPreloadStaleTime: 0,
    context: {
      queryClient,
      isHistoryTraversal(state: ParsedHistoryState) {
        return traversalKey !== undefined && state.__TSR_key === traversalKey;
      },
    },
    notFoundMode: "root",
    // The D-pad focus owner already restores the viewport.
    scrollRestoration: () => false,
    parseSearch: (search) => Object.fromEntries(new URLSearchParams(search)),
    stringifySearch(search) {
      const params = new URLSearchParams();
      for (const [key, value] of Object.entries(search)) {
        if (typeof value === "string") params.set(key, value);
      }
      const query = params.toString();
      return query ? `?${query}` : "";
    },
  });
}

declare module "@tanstack/react-router" {
  interface Register {
    router: ReturnType<typeof createTvRouter>;
  }
}

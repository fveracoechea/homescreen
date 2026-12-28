import type { ParsedHistoryState, RouterHistory } from "@tanstack/history";
import type { QueryClient } from "@tanstack/react-query";
import { createRouter } from "@tanstack/react-router";
import { isDetailPath } from "./lib/detail-preview";
import { Discovery } from "./modules/discovery/main";
import { routeTree } from "./routeTree.gen";

export function createTvRouter(queryClient: QueryClient, history: RouterHistory) {
  let traversalKey: string | undefined;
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
    defaultViewTransition: globalThis.CSS?.supports(
      "selector(:active-view-transition-type(detail-return))",
    )
      ? {
          types(change) {
            const { fromLocation, toLocation } = change;
            const destination = toLocation.pathname;
            if (!fromLocation || !isDetailPath(fromLocation.pathname)) return false;
            if (destination !== "/" && destination !== "/explore") return false;
            return window.matchMedia("(prefers-reduced-motion: no-preference)").matches
              ? ["detail-return"]
              : false;
          },
        }
      : false,
    context: {
      queryClient,
      exploreTab: Discovery.exploreSearch.rememberTab(history),
      isHistoryTraversal(state: ParsedHistoryState) {
        return traversalKey !== undefined && state.__TSR_key === traversalKey;
      },
    },
    notFoundMode: "root",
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

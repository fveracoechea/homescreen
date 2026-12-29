import type { RouterHistory } from "@tanstack/history";
import type { QueryClient } from "@tanstack/react-query";
import { createRouter } from "@tanstack/react-router";
import { Discovery } from "./modules/discovery/main";
import { Navigation } from "./modules/navigation/main";
import { routeTree } from "./routeTree.gen";

export function createTvRouter(queryClient: QueryClient, history: RouterHistory) {
  const isHistoryTraversal = Navigation.trackTraversal(history);
  return createRouter({
    routeTree,
    history,
    defaultPreloadStaleTime: 0,
    context: {
      queryClient,
      exploreTab: Discovery.exploreSearch.rememberTab(history),
      isHistoryTraversal,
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

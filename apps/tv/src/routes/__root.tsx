import type { QueryClient } from "@tanstack/react-query";
import type { ParsedHistoryState } from "@tanstack/history";
import { createRootRouteWithContext } from "@tanstack/react-router";
import { App } from "../App";
import { Page } from "../components/layout/layout";
import { Text } from "../components/typography/typography";

interface RouterContext {
  queryClient: QueryClient;
  getExploreTabHref(this: void): string;
  isHistoryTraversal(this: void, state: ParsedHistoryState): boolean;
}

export const Route = createRootRouteWithContext<RouterContext>()({
  component: App,
  notFoundComponent: NotFound,
});

function NotFound() {
  return (
    <Page className="py-12">
      <Text as="h1" size="title">
        Screen not found
      </Text>
      <Text as="p">Use Home or Settings to continue.</Text>
    </Page>
  );
}

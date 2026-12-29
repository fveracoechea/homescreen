import { expect, test } from "bun:test";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderToStaticMarkup } from "react-dom/server";
import { allSettingsDestination } from "../query-options/main";
import { Settings } from "./main";

test.each([
  ["allSettings", true],
  ["remoteInstructions", false],
] as const)("LG TV settings renders the appropriate shortcut for %s", (destination, shortcut) => {
  const client = new QueryClient();
  try {
    client.setQueryData(allSettingsDestination.queryKey, destination);
    const markup = renderToStaticMarkup(
      <QueryClientProvider client={client}>
        <Settings />
      </QueryClientProvider>,
    );
    expect(markup.includes("Open LG All Settings")).toBe(shortcut);
    expect(markup).toContain("Hold Settings on your LG remote to open All Settings.");
  } finally {
    client.clear();
  }
});

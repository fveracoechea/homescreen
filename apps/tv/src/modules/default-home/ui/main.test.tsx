import { expect, test } from "bun:test";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderToStaticMarkup } from "react-dom/server";
import { installNativeBridge } from "../../../testing/native-bridge";

test("Default Home explains how to recover a missing permission", async () => {
  installNativeBridge(() => ({
    returnValue: true,
    apiVersion: 3,
    root: true,
    permitted: false,
    isSelectedHome: false,
  }));
  const { homeStatus } = await import("../query-options/main");
  const { Settings } = await import("./main");
  const client = new QueryClient();
  try {
    await client.fetchQuery(homeStatus);
    const markup = renderToStaticMarkup(
      <QueryClientProvider client={client}>
        <Settings />
      </QueryClientProvider>,
    );
    expect(markup).toContain("Permission missing");
    expect(markup).toContain("Reinstall Homescreen after opening Home Chooser.");
    expect(markup).not.toContain("Open Home Chooser to finish its root service setup.");
  } finally {
    client.clear();
  }
});

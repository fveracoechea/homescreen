import { expect, test } from "bun:test";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderToStaticMarkup } from "react-dom/server";
import { View } from "./main";

test("Inputs explains the TV requirement when discovery is unavailable", () => {
  const client = new QueryClient();
  try {
    const markup = renderToStaticMarkup(
      <QueryClientProvider client={client}>
        <View />
      </QueryClientProvider>,
    );
    expect(markup).toContain("HDMI discovery is available on a supported webOS TV.");
    expect(markup).not.toContain("Checking HDMI inputs");
    expect(markup).not.toContain("Open TV input picker");
  } finally {
    client.clear();
  }
});

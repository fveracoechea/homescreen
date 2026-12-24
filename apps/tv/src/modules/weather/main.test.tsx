import { expect, test } from "bun:test";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderToStaticMarkup } from "react-dom/server";
import { Weather } from "./main";

test("the forecast surface does not leave an empty slot when weather is disabled", () => {
  const client = new QueryClient();
  try {
    client.setQueryData(["weather"], null);
    expect(
      renderToStaticMarkup(
        <QueryClientProvider client={client}>
          <Weather.UI.Forecast now={0} />
        </QueryClientProvider>,
      ),
    ).toBe("");
  } finally {
    client.clear();
  }
});

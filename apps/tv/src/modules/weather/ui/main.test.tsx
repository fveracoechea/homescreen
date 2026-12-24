import { expect, test } from "bun:test";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderToStaticMarkup } from "react-dom/server";
import { queryOptions } from "../query-options/main";
import { Forecast } from "./main";

test("current conditions render when the reading has no hourly series", () => {
  const client = new QueryClient();
  try {
    client.setQueryData(queryOptions.forecast().queryKey, {
      temperatureF: 48,
      timeZone: "UTC",
      conditionCode: 61,
      isDay: true,
      hourly: [],
      nextDays: [],
    });
    const markup = renderToStaticMarkup(
      <QueryClientProvider client={client}>
        <Forecast now={0} />
      </QueryClientProvider>,
    );
    expect(markup).toContain("48°F");
    expect(markup).toContain("Rain");
    expect(markup).not.toContain('data-slot="weather-chart"');
  } finally {
    client.clear();
  }
});

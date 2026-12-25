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
    expect(markup).not.toContain('data-slot="weather-hourly"');
  } finally {
    client.clear();
  }
});

test.each([
  {
    timeZone: "America/New_York",
    now: "2026-11-01T03:52:00Z",
    timestamps: ["2026-11-01T04:00:00Z", "2026-11-01T05:00:00Z", "2026-11-01T06:00:00Z"],
    labels: ["12 AM EDT", "1 AM EDT", "1 AM EST"],
  },
  {
    timeZone: "America/New_York",
    now: "2026-03-08T05:52:00Z",
    timestamps: ["2026-03-08T06:00:00Z", "2026-03-08T07:00:00Z", "2026-03-08T09:00:00Z"],
    labels: ["1 AM EST", "3 AM EDT", "5 AM EDT"],
  },
  {
    timeZone: "Asia/Kolkata",
    now: "2026-01-01T10:05:00Z",
    timestamps: ["2026-01-01T10:30:00Z", "2026-01-01T11:30:00Z", "2026-01-01T21:30:00Z"],
    labels: ["4 PM GMT+5:30", "5 PM GMT+5:30", "3 AM GMT+5:30"],
  },
])("keeps partial forecasts in timestamp order for $timeZone at $now", (scenario) => {
  const { timeZone, now, timestamps, labels } = scenario;
  const client = new QueryClient();
  try {
    client.setQueryData(queryOptions.forecast().queryKey, {
      temperatureF: 48,
      timeZone,
      conditionCode: 61,
      isDay: true,
      hourly: timestamps
        .map((timestamp) => ({
          timestamp: Date.parse(timestamp),
          temperatureF: 50,
          humidityPercent: null,
        }))
        .reverse(),
      nextDays: [],
    });
    const markup = renderToStaticMarkup(
      <QueryClientProvider client={client}>
        <Forecast now={Date.parse(now)} />
      </QueryClientProvider>,
    );
    const times = [...markup.matchAll(/<time[^>]*dateTime="([^"]+)">([^<]+)<span[^>]*>([^<]+)/g)];
    expect(times.map(([, timestamp]) => timestamp)).toEqual(
      timestamps.map((timestamp) => new Date(timestamp).toISOString()),
    );
    expect(times.map(([, , hour, zone]) => `${hour}${zone}`)).toEqual([...labels]);
    expect(markup.match(/>Unknown conditions<\/span>/g)).toHaveLength(3);
  } finally {
    client.clear();
  }
});

import { expect, test } from "bun:test";
import { QueryClient } from "@tanstack/react-query";
import { queryOptions, type WeatherReading } from "./main";

test("disabled weather is not polled while available readings are refreshed", () => {
  const client = new QueryClient();
  const options = queryOptions.forecast();
  try {
    const queryKey: string[] = options.queryKey;
    const query = client
      .getQueryCache()
      .build<WeatherReading | null, Error, WeatherReading | null, string[]>(client, { queryKey });
    query.setData(null);
    if (typeof options.refetchInterval !== "function") throw new Error("Missing weather query");
    expect(options.refetchInterval(query)).toBe(false);
    query.setData({
      temperatureF: 51,
      timeZone: "UTC",
      conditionCode: 0,
      isDay: true,
      hourly: [],
      nextDays: [],
    });
    expect(options.refetchInterval(query)).toBe(15 * 60 * 1000);
  } finally {
    client.clear();
  }
});

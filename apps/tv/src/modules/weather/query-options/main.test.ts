import "../../../testing/dom";
import { expect, spyOn, test, vi } from "bun:test";
import { QueryClient, QueryObserver } from "@tanstack/react-query";
import { weatherRpcResponse } from "../../../testing/media-fixtures";
import { queryOptions } from "./main";

const interval = 15 * 60 * 1000;
const reading = {
  temperatureF: 51,
  timeZone: "UTC",
  conditionCode: 0,
  isDay: true,
  hourly: [],
  nextDays: [],
};
const unavailable = {
  _tag: "Failure",
  cause: [{ _tag: "Fail", error: { _tag: "WeatherUnavailable" } }],
};

function weatherFetch(respond: (request: Request) => Promise<Response | undefined>) {
  Object.assign(globalThis, { location: new URL("http://localhost/") });
  return spyOn(globalThis, "fetch").mockImplementation(
    Object.assign(
      async (input: RequestInfo | URL, init?: RequestInit) => {
        const response = await respond(new Request(input, init));
        if (!response) throw new Error("Expected a Weather RPC request");
        return response;
      },
      { preconnect: globalThis.fetch.preconnect },
    ),
  );
}

test("a permanent Weather error stays idle until manually refreshed", async () => {
  const client = new QueryClient();
  const options = queryOptions.forecast();
  let healthy = false;
  const fetch = weatherFetch((request) =>
    weatherRpcResponse(
      request,
      healthy ? { _tag: "Success", value: { weather: reading } } : unavailable,
    ),
  );
  vi.useFakeTimers();
  const observer = new QueryObserver(client, options);
  const settled = Promise.withResolvers<void>();
  let unsubscribe = observer.subscribe(({ fetchStatus }) => {
    if (fetchStatus === "idle") settled.resolve();
  });
  try {
    await settled.promise;
    expect(observer.getCurrentResult().error).toHaveProperty("_tag", "WeatherUnavailable");
    expect(observer.getCurrentResult().data).toBeUndefined();
    expect(observer.shouldFetchOnReconnect()).toBe(false);
    expect(observer.shouldFetchOnWindowFocus()).toBe(false);
    vi.advanceTimersByTime(interval * 2);
    expect(fetch).toHaveBeenCalledTimes(1);

    unsubscribe();
    const remount = new QueryObserver(client, options);
    unsubscribe = remount.subscribe(() => {});
    expect(remount.getCurrentResult().fetchStatus).toBe("idle");
    expect(fetch).toHaveBeenCalledTimes(1);

    healthy = true;
    expect((await remount.refetch()).data).toEqual(reading);
    expect(fetch).toHaveBeenCalledTimes(2);
  } finally {
    unsubscribe();
    client.clear();
    vi.useRealTimers();
    fetch.mockRestore();
  }
}, 2000);

test.each(["RPC outage", "offline"])(
  "Weather recovers after %s even with a cached absence",
  async (failure) => {
    const client = new QueryClient();
    let calls = 0;
    const fetch = weatherFetch(async (request) => {
      calls += 1;
      if (calls === 1) return weatherRpcResponse(request);
      if (calls === 2) {
        if (failure === "offline") throw new TypeError("Failed to fetch");
        const response = await weatherRpcResponse(request, unavailable);
        response?.headers.set("homescreen-media-recovery", "retry");
        return response;
      }
      return weatherRpcResponse(request, {
        _tag: "Success",
        value: { weather: { ...reading, temperatureF: calls === 3 ? 51 : 52 } },
      });
    });
    vi.useFakeTimers();
    const observer = new QueryObserver(client, queryOptions.forecast());
    let settled = Promise.withResolvers<void>();
    const unsubscribe = observer.subscribe(({ fetchStatus }) => {
      if (fetchStatus === "idle") settled.resolve();
    });
    try {
      await settled.promise;
      expect(observer.getCurrentResult().data).toBeNull();
      vi.advanceTimersByTime(interval);
      expect(fetch).toHaveBeenCalledTimes(1);

      const failed = await observer.refetch();
      expect(failed.error).toHaveProperty("_tag", "WeatherUnavailable");
      expect(failed.data).toBeNull();
      expect(observer.shouldFetchOnReconnect()).toBe(true);
      vi.advanceTimersByTime(interval - 1);
      expect(fetch).toHaveBeenCalledTimes(2);
      settled = Promise.withResolvers<void>();
      vi.advanceTimersByTime(1);
      await settled.promise;
      expect(observer.getCurrentResult().data).toEqual(reading);
      expect(fetch).toHaveBeenCalledTimes(3);

      settled = Promise.withResolvers<void>();
      vi.advanceTimersByTime(interval);
      await settled.promise;
      expect(observer.getCurrentResult().data?.temperatureF).toBe(52);
      expect(fetch).toHaveBeenCalledTimes(4);
    } finally {
      unsubscribe();
      client.clear();
      vi.useRealTimers();
      fetch.mockRestore();
    }
  },
  2000,
);

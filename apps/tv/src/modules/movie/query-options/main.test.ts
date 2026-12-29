import "../../../testing/dom";
import { expect, spyOn, test, vi } from "bun:test";
import { QueryClient, QueryObserver } from "@tanstack/react-query";
import { filmRpcResponse, mediaResponse } from "../../../testing/media-fixtures";
import { queryOptions } from "./main";

function mockLocation() {
  const originalLocation = Object.getOwnPropertyDescriptor(globalThis, "location");
  Object.defineProperty(globalThis, "location", {
    configurable: true,
    value: new URL("http://127.0.0.1:3012/"),
  });
  return () => {
    if (originalLocation) Object.defineProperty(globalThis, "location", originalLocation);
    else Reflect.deleteProperty(globalThis, "location");
  };
}

test.each([undefined, "", "01", "1000000000"])(
  "movie details cache invalid links (%s) without a request",
  async (id) => {
    const queries = new QueryClient();
    const wire = spyOn(globalThis, "fetch");
    try {
      const options = queryOptions.detail({ id });
      await expect(queries.query(options)).resolves.toEqual({ _tag: "InvalidLink" });
      expect(queries.getQueryData(options.queryKey)).toEqual({ _tag: "InvalidLink" });
      expect(wire).not.toHaveBeenCalled();
    } finally {
      wire.mockRestore();
      queries.clear();
    }
  },
);

test("a missing Movie does not start automatic recovery and can be fetched later", async () => {
  const queryClient = new QueryClient();
  const restoreLocation = mockLocation();
  const wire = spyOn(globalThis, "fetch").mockImplementation(
    Object.assign(
      async (input: RequestInfo | URL, init?: RequestInit) =>
        (await filmRpcResponse(new Request(input, init), () => null)) ??
        new Response(null, { status: 400 }),
      { preconnect: globalThis.fetch.preconnect },
    ),
  );
  vi.useFakeTimers();
  const observer = new QueryObserver(queryClient, queryOptions.detail({ id: "693134" }));
  const settled = Promise.withResolvers<void>();
  let unsubscribe = observer.subscribe(({ fetchStatus }) => {
    if (fetchStatus === "idle") settled.resolve();
  });
  try {
    await settled.promise;
    expect(observer.getCurrentResult()).toMatchObject({
      data: { _tag: "NotFound" },
      error: null,
      status: "success",
    });
    expect(observer.shouldFetchOnReconnect()).toBe(false);
    expect(observer.shouldFetchOnWindowFocus()).toBe(false);
    vi.advanceTimersByTime(60000);
    expect(wire).toHaveBeenCalledTimes(1);

    unsubscribe();
    const remount = new QueryObserver(queryClient, queryOptions.detail({ id: "693134" }));
    unsubscribe = remount.subscribe(() => {});
    expect(remount.getCurrentResult().fetchStatus).toBe("idle");
    expect(wire).toHaveBeenCalledTimes(1);

    wire.mockImplementation(
      Object.assign(mediaResponse, { preconnect: globalThis.fetch.preconnect }),
    );
    unsubscribe();
    vi.advanceTimersByTime(61_000);
    const refreshed = new QueryObserver(queryClient, queryOptions.detail({ id: "693134" }));
    const found = Promise.withResolvers<void>();
    unsubscribe = refreshed.subscribe(({ isFetching }) => {
      if (!isFetching) found.resolve();
    });
    expect(refreshed.getCurrentResult()).toMatchObject({
      data: { _tag: "NotFound" },
      isFetching: true,
    });
    await found.promise;
    expect(refreshed.getCurrentResult().data).toMatchObject({
      _tag: "Found",
      details: { film: { id: 693134 } },
    });
    expect(wire).toHaveBeenCalledTimes(2);
  } finally {
    unsubscribe();
    queryClient.clear();
    vi.useRealTimers();
    wire.mockRestore();
    restoreLocation();
  }
}, 2000);

test("a transport failure stays on the Movie error path and polls for recovery", async () => {
  const client = new QueryClient();
  const restoreLocation = mockLocation();
  const wire = spyOn(globalThis, "fetch").mockRejectedValue(new TypeError("Failed to fetch"));
  vi.useFakeTimers();
  const observer = new QueryObserver(client, queryOptions.detail({ id: "693134" }));
  const failed = Promise.withResolvers<void>();
  const recovered = Promise.withResolvers<void>();
  const unsubscribe = observer.subscribe(({ isError, isSuccess }) => {
    if (isError) failed.resolve();
    if (isSuccess) recovered.resolve();
  });
  try {
    await failed.promise;
    const result = observer.getCurrentResult();
    expect(result.data).toBeUndefined();
    expect(result.error).toHaveProperty("_tag", "MediaUnavailable");
    expect(observer.shouldFetchOnReconnect()).toBe(true);
    expect(wire).toHaveBeenCalledTimes(1);

    wire.mockImplementation(
      Object.assign(mediaResponse, { preconnect: globalThis.fetch.preconnect }),
    );
    vi.advanceTimersByTime(29_999);
    expect(wire).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(1);
    await recovered.promise;
    expect(observer.getCurrentResult().data).toMatchObject({
      _tag: "Found",
      details: { film: { id: 693134 } },
    });
    expect(wire).toHaveBeenCalledTimes(2);
  } finally {
    unsubscribe();
    client.clear();
    vi.useRealTimers();
    wire.mockRestore();
    restoreLocation();
  }
}, 2000);

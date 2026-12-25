import "../../../testing/dom";
import { expect, spyOn, test, vi } from "bun:test";
import { QueryClient, QueryObserver } from "@tanstack/react-query";
import { filmRpcResponse, mediaResponse } from "../../../testing/media-fixtures";
import { queryOptions } from "./main";

test.each([undefined, "", "01", "1000000000"])(
  "movie details reject invalid IDs (%s) without a request",
  async (id) => {
    const queries = new QueryClient();
    const wire = spyOn(globalThis, "fetch");
    try {
      const result = queries.query(queryOptions.detail({ id }));
      await expect(result).rejects.toHaveProperty("_tag", "MediaApi.InvalidMediaId");
      expect(wire).not.toHaveBeenCalled();
    } finally {
      wire.mockRestore();
      queries.clear();
    }
  },
);

test("a missing Movie does not start automatic recovery and can be fetched later", async () => {
  const queryClient = new QueryClient();
  Object.assign(globalThis, { location: new URL("http://127.0.0.1:3012/") });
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
    expect(observer.getCurrentResult().error).toHaveProperty("_tag", "MediaNotFound");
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
    expect((await remount.refetch()).data?.film.id).toBe(693134);
    expect(wire).toHaveBeenCalledTimes(2);
  } finally {
    unsubscribe();
    queryClient.clear();
    vi.useRealTimers();
    wire.mockRestore();
  }
}, 2000);

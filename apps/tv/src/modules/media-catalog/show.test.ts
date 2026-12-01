import { afterEach, expect, spyOn, test } from "bun:test";
import { isCancelledError, QueryClient } from "@tanstack/react-query";
import { Window } from "happy-dom";
import { MediaCatalog } from "./main";

const queries = new QueryClient();

afterEach(() => queries.clear());

test("show queries POST the selected series and region without changing their cache keys", async () => {
  const browser = new Window({ url: "http://127.0.0.1:3012/" });
  Object.assign(globalThis, { location: browser.location });
  const wire = spyOn(globalThis, "fetch").mockImplementation(
    Object.assign(
      async (input: RequestInfo | URL, init?: RequestInit) => {
        const request = new Request(input, init);
        expect(new URL(request.url).pathname).toBe("/media/rpc");
        expect(request.method).toBe("POST");
        expect(await request.json()).toMatchObject({
          tag: "Show",
          payload: { id: 22, region: "GB" },
        });
        return new Response(null, { status: 503 });
      },
      { preconnect: globalThis.fetch.preconnect },
    ),
  );
  const options = MediaCatalog.show({ id: "22", region: "GB" });
  try {
    expect([...options.queryKey]).toEqual(["live-media", "show", "22", "GB"]);
    const failure = await queries.fetchQuery(options).catch((error: unknown) => error);
    expect(failure).toHaveProperty("_tag", "MediaUnavailable");
    expect(wire).toHaveBeenCalledTimes(1);
  } finally {
    wire.mockRestore();
    await browser.happyDOM.close();
  }
});

test("cancelling a show query aborts its HTTP request", async () => {
  const browser = new Window({ url: "http://127.0.0.1:3012/" });
  Object.assign(globalThis, { location: browser.location });
  const started = Promise.withResolvers<void>();
  const cancelled = Promise.withResolvers<void>();
  const wire = spyOn(globalThis, "fetch").mockImplementation(
    Object.assign(
      (input: RequestInfo | URL, init?: RequestInit) => {
        const request = new Request(input, init);
        request.signal.addEventListener("abort", () => cancelled.resolve(), { once: true });
        started.resolve();
        return cancelled.promise.then(() => Response.error());
      },
      { preconnect: globalThis.fetch.preconnect },
    ),
  );
  const options = MediaCatalog.show({ id: "22", region: "US" });
  const pending = queries.fetchQuery(options).catch((error: unknown) => error);
  try {
    await started.promise;
    await queries.cancelQueries({ queryKey: options.queryKey });
    expect(isCancelledError(await pending)).toBe(true);
    await cancelled.promise;
    expect(queries.getQueryData(options.queryKey)).toBeUndefined();
  } finally {
    cancelled.resolve();
    wire.mockRestore();
    await browser.happyDOM.close();
  }
}, 2000);

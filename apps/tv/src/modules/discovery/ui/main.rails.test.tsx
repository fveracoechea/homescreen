import "../../../testing/dom";
import { expect, spyOn, test } from "bun:test";
import { createRoot } from "react-dom/client";
import { act } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Window } from "happy-dom";
import { RouterProvider } from "@tanstack/react-router";
import { createFileHistory } from "../../../lib/file-history";
import { createTvRouter } from "../../../router";
import { discoveryRpcFixture, weatherRpcResponse } from "../../../testing/media-fixtures";
import type { DiscoveryQuery } from "../query-options/main";
const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });

function expectNaturalTitleHeight(root: Element) {
  const className = root.querySelector("#popular-panel h3")?.parentElement?.className;
  expect(className).toContain("line-clamp-3");
  expect(className).not.toContain("min-h-");
  const title = root.querySelector("#popular-panel h3");
  expect(title?.textContent).toBe("rent");
  const tile = title?.closest("a");
  expect(tile?.textContent).toContain("Audience score 7.8");
  expect(tile?.textContent).toContain("2026");
  expect(root.querySelector("#popular-panel li p")).toBeNull();
}

interface VisibilityEntry {
  isIntersecting: boolean;
}

test("home loads rows on visibility, fetches only the changed category, and reuses cached tabs", async () => {
  const browser = new Window({ url: "http://127.0.0.1:3021/" });
  const originalObserver = globalThis.IntersectionObserver;
  const observers: { element?: Element; enter: () => void }[] = [];
  function observeVisibility(callback: (entries: VisibilityEntry[]) => void) {
    const record: { element?: Element; enter: () => void } = {
      enter: () => callback([{ isIntersecting: true }]),
    };
    observers.push(record);
    return {
      observe(element: Element) {
        record.element = element;
      },
      disconnect() {},
    };
  }

  Object.assign(globalThis, {
    window: browser,
    document: browser.document,
    location: browser.location,
    IntersectionObserver: observeVisibility,
  });
  const requests: DiscoveryQuery[] = [];
  const trending = Promise.withResolvers<void>();
  const pending = Promise.withResolvers<Response>();
  let cancelled = false;
  const wire = spyOn(globalThis, "fetch").mockImplementation(
    Object.assign(
      async (input: RequestInfo | URL, init?: RequestInit) => {
        const request = new Request(input, init);
        const url = new URL(request.url);
        const weather = await weatherRpcResponse(request);
        if (weather) return weather;
        expect(url.pathname).toBe("/media/rpc");
        return discoveryRpcFixture(request, async (query) => {
          requests.push(query);
          if (query.section === "trending") await trending.promise;
          if (query.category === "tv") {
            request.signal.addEventListener("abort", () => {
              cancelled = true;
            });
            return pending.promise;
          }
          return {
            source: "live",
            items: [
              {
                id: 11,
                kind: "movie",
                title: query.category,
                rating: 7.81,
                year: "2026",
                overview: "Live metadata",
                artwork: null,
                poster: null,
                trailer: { key: "AbCdEfGhI_1", name: "Official trailer" },
              },
            ],
          };
        });
      },
      { preconnect: globalThis.fetch.preconnect },
    ),
  );
  const root = document.createElement("div");
  const rootView = createRoot(root);
  const history = createFileHistory();
  const router = createTvRouter(client, history);
  document.body.append(root);
  async function flush() {
    await act(async () => {
      await Bun.sleep(20);
    });
  }

  try {
    await act(async () =>
      rootView.render(
        <QueryClientProvider client={client}>
          <RouterProvider router={router} />
        </QueryClientProvider>,
      ),
    );
    expect(root.querySelector("h1#home-heading") !== null).toBe(true);
    expect(root.querySelector("#trending-panel output .aspect-\\[2\\/3\\]") !== null).toBe(true);
    expect(root.querySelectorAll('#trending-panel [aria-hidden="true"] > li')).toHaveLength(6);
    expect(root.querySelector("#trailers-panel output .aspect-video") !== null).toBe(true);
    expect(root.querySelectorAll('#trailers-panel [aria-hidden="true"] > li')).toHaveLength(4);
    expect(root.querySelector("#popular-panel output [data-nav-id]")).toBeNull();
    trending.resolve();
    await flush();
    await flush();
    expect(requests).toEqual([{ section: "trending", category: "today", region: "US" }]);
    expect(root.querySelector("#trending-panel")?.textContent).toContain("today");
    await act(async () =>
      observers.find((entry) => entry.element?.closest("#trailers-panel"))?.enter(),
    );
    await flush();
    expect(requests.at(-1)).toEqual({ section: "trailers", category: "popular", region: "US" });
    expect(root.querySelector("#trailers-panel a")?.getAttribute("href")).toBe(
      "https://www.youtube.com/watch?v=AbCdEfGhI_1",
    );
    await act(async () =>
      observers.find((entry) => entry.element?.closest("#popular-panel"))?.enter(),
    );
    await flush();
    expect(requests).toHaveLength(3);
    await act(async () => root.querySelector<HTMLButtonElement>("#popular-tab-rent")?.click());
    await flush();
    expect(requests).toHaveLength(4);
    expect(requests.at(-1)).toEqual({ section: "popular", category: "rent", region: "US" });
    expect(root.querySelector("#popular-panel")?.textContent).toContain("rent");
    expectNaturalTitleHeight(root);
    expect(root.querySelector("#trending-panel")?.textContent).toContain("today");
    expect(root.querySelector("#trending-panel output")).toBeNull();
    expect(root.querySelectorAll("#trending-panel li a")).toHaveLength(1);
    await act(async () => root.querySelector<HTMLButtonElement>("#popular-tab-streaming")?.click());
    await flush();
    expect(requests).toHaveLength(4);
    await act(async () => root.querySelector<HTMLButtonElement>("#popular-tab-tv")?.click());
    expect(root.querySelector("#popular-panel")?.textContent).toContain("Updating popular titles");
    expect(root.querySelector("#popular-panel a")?.textContent).toContain("streaming");
    await act(async () => root.querySelector<HTMLButtonElement>("#popular-tab-rent")?.click());
    await flush();
    expect(cancelled).toBe(true);
    pending.resolve(Response.json({ source: "live", items: [] }));
    await flush();
    expect(root.querySelector("#popular-panel")?.textContent).toContain("rent");
    expect(root.querySelector("#popular-tab-rent")?.getAttribute("aria-selected")).toBe("true");
    await act(async () => root.querySelector<HTMLButtonElement>("#trending-tab-week")?.click());
    await flush();
    expect(root.querySelector("h1")?.id).toBe("home-heading");
    expect(root.querySelector("#trending-panel")?.textContent).toContain("week");
    expect(requests.at(-1)).toEqual({ section: "trending", category: "week", region: "US" });
    expect(browser.location.search).toContain("trending%3Dweek");
  } finally {
    trending.resolve();
    await act(async () => rootView.unmount());
    history.destroy();
    client.clear();
    wire.mockRestore();
    Object.assign(globalThis, { IntersectionObserver: originalObserver });
    await browser.happyDOM.close();
  }
});

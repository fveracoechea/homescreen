import { expect, spyOn, test } from "bun:test";
import { render } from "preact";
import { act } from "preact/test-utils";
import { QueryClient, QueryClientProvider } from "@tanstack/preact-query";
import { Window } from "happy-dom";
import { App } from "../../../App";
import { FileLocationProvider } from "../../../lib/file-location";
import { filmFixture } from "../../../testing/media-fixtures";
const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });

function expectNaturalTitleHeight(root: Element) {
  const className = root.querySelector("#popular-panel h3")?.parentElement?.className;
  expect(className).toContain("line-clamp-3");
  expect(className).not.toContain("min-h-");
  const title = root.querySelector("#popular-panel h3");
  expect(title?.textContent).toBe("rent 2026");
  expect(title?.querySelector("span")?.className).toContain("text-[var(--color-muted)]");
  expect(root.querySelector("#popular-panel li p")).toBeNull();
}

test("home loads rows on visibility, fetches only the changed category, and reuses cached tabs", async () => {
  const browser = new Window({ url: "http://127.0.0.1:3021/" });
  const originalObserver = globalThis.IntersectionObserver;
  const observers: { element?: Element; enter: () => void }[] = [];
  function observeVisibility(callback: (entries: { isIntersecting: boolean }[]) => void) {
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
  const requests: URL[] = [];
  const pending = Promise.withResolvers<Response>();
  let cancelled = false;
  const wire = spyOn(globalThis, "fetch").mockImplementation(
    Object.assign(
      async (input: RequestInfo | URL, init?: RequestInit) => {
        const request = new Request(input, init);
        const url = new URL(request.url);
        if (url.pathname === "/media/movies/11")
          return Response.json({
            ...filmFixture(),
            film: { ...filmFixture().film, id: 11, title: "today" },
          });
        requests.push(url);
        if (url.searchParams.get("category") === "tv") {
          request.signal.addEventListener("abort", () => {
            cancelled = true;
          });
          return pending.promise;
        }
        const title = url.searchParams.get("category") ?? "Movie";
        return Response.json({
          source: "live",
          items: [
            {
              id: 11,
              kind: "movie",
              title,
              year: "2026",
              overview: "Live metadata",
              artwork: null,
              poster: null,
              trailer: { key: "AbCdEfGhI_1", name: "Official trailer" },
            },
          ],
        });
      },
      { preconnect: globalThis.fetch.preconnect },
    ),
  );
  const root = document.createElement("div");
  document.body.append(root);
  async function flush() {
    await act(async () => {
      await Bun.sleep(20);
    });
  }

  try {
    await act(() =>
      render(
        <QueryClientProvider client={client}>
          <FileLocationProvider>
            <App />
          </FileLocationProvider>
        </QueryClientProvider>,
        root,
      ),
    );
    expect(root.querySelector('[aria-label="Loading featured title"]') !== null).toBe(true);
    expect(root.querySelector("#trending-panel output .aspect-\\[2\\/3\\]") !== null).toBe(true);
    expect(root.querySelectorAll('#trending-panel [aria-hidden="true"] > li')).toHaveLength(6);
    expect(root.querySelector("#trailers-panel output .aspect-video") !== null).toBe(true);
    expect(root.querySelectorAll('#trailers-panel [aria-hidden="true"] > li')).toHaveLength(4);
    expect(root.querySelector("#popular-panel output [data-nav-id]")).toBeNull();
    await flush();
    await flush();
    expect(requests.map((url) => url.searchParams.get("section"))).toEqual(["trending"]);
    expect(root.querySelector("#featured-title")?.textContent).toBe("today");
    await act(() => observers.find((entry) => entry.element?.closest("#trailers-panel"))?.enter());
    await flush();
    expect(requests.at(-1)?.searchParams.get("section")).toBe("trailers");
    expect(root.querySelector("#trailers-panel a")?.getAttribute("href")).toBe(
      "https://www.youtube.com/watch?v=AbCdEfGhI_1",
    );
    await act(() => observers.find((entry) => entry.element?.closest("#popular-panel"))?.enter());
    await flush();
    expect(requests).toHaveLength(3);
    await act(() => root.querySelector<HTMLButtonElement>("#popular-tab-rent")?.click());
    await flush();
    expect(requests).toHaveLength(4);
    expect(requests.at(-1)?.searchParams.get("category")).toBe("rent");
    expect(root.querySelector("#popular-panel")?.textContent).toContain("rent");
    expectNaturalTitleHeight(root);
    expect(root.querySelector("#trending-panel")?.textContent).toContain("today");
    expect(root.querySelector("#trending-panel output")).toBeNull();
    expect(root.querySelectorAll('#trending-panel li[class*="card-reveal"]')).toHaveLength(1);
    await act(() => root.querySelector<HTMLButtonElement>("#popular-tab-streaming")?.click());
    await flush();
    expect(requests).toHaveLength(4);
    await act(() => root.querySelector<HTMLButtonElement>("#popular-tab-tv")?.click());
    expect(root.querySelector("#popular-panel")?.textContent).toContain("Loading popular titles");
    await act(() => root.querySelector<HTMLButtonElement>("#popular-tab-rent")?.click());
    await flush();
    expect(cancelled).toBe(true);
    pending.resolve(Response.json({ source: "live", items: [] }));
    await flush();
    expect(root.querySelector("#popular-panel")?.textContent).toContain("rent");
    expect(root.querySelector("#popular-tab-rent")?.getAttribute("aria-selected")).toBe("true");
    await act(() => root.querySelector<HTMLButtonElement>("#trending-tab-week")?.click());
    await flush();
    expect(root.querySelector("#featured-title")?.textContent).toBe("today");
    expect(root.querySelector("#trending-panel")?.textContent).toContain("week");
    expect(requests.at(-1)?.searchParams.get("section")).toBe("trending");
    expect(requests.at(-1)?.searchParams.get("category")).toBe("week");
    expect(browser.location.search).toContain("trending%3Dweek");
  } finally {
    await act(() => render(null, root));
    client.clear();
    wire.mockRestore();
    Object.assign(globalThis, { IntersectionObserver: originalObserver });
    await browser.happyDOM.close();
  }
});

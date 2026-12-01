import "../../../testing/dom";
import { expect, spyOn, test } from "bun:test";
import { createRoot } from "react-dom/client";
import { act } from "react";
import { Window } from "happy-dom";
import { RouterProvider } from "@tanstack/react-router";
import { createFileHistory } from "../../../lib/file-history";
import { createTvRouter } from "../../../router";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { mediaResponse } from "../../../testing/media-fixtures";

async function flush() {
  await act(async () => {
    await Bun.sleep(30);
  });
}

test("home categories and detail return links work without URLSearchParams.size", async () => {
  const browser = new Window({ url: "http://localhost/" });
  Object.assign(globalThis, {
    window: browser,
    document: browser.document,
    location: browser.location,
  });
  const wire = spyOn(globalThis, "fetch").mockImplementation(
    Object.assign(
      async (input: RequestInfo | URL, init?: RequestInit) => mediaResponse(input, init),
      {
        preconnect: globalThis.fetch.preconnect,
      },
    ),
  );
  const client = new QueryClient();
  const root = document.createElement("div");
  const rootView = createRoot(root);
  const history = createFileHistory();
  const router = createTvRouter(client, history);
  document.body.append(root);
  const paramsPrototype = URLSearchParams.prototype;
  const size = Object.getOwnPropertyDescriptor(paramsPrototype, "size");
  try {
    Reflect.deleteProperty(paramsPrototype, "size");
    expect("size" in new URLSearchParams()).toBe(false);
    await act(async () =>
      rootView.render(
        <QueryClientProvider client={client}>
          <RouterProvider router={router} />
        </QueryClientProvider>,
      ),
    );
    await flush();
    await flush();
    const homeHistoryLength = browser.history.length;
    const streaming = root.querySelector("#popular-panel")?.textContent;
    expect(streaming).not.toContain("listings in");
    await act(async () => root.querySelector<HTMLButtonElement>("#popular-tab-rent")?.click());
    await flush();
    expect(root.querySelector("#popular-panel")?.textContent).not.toBe(streaming);
    expect(root.querySelector("#popular-panel")?.textContent).not.toContain(
      "Rental listings in United States",
    );
    const popularTrailers = root.querySelector("#trailers-panel")?.textContent;
    await act(async () => root.querySelector<HTMLButtonElement>("#trailers-tab-tv")?.click());
    await flush();
    expect(root.querySelector("#trailers-panel")?.textContent).not.toBe(popularTrailers);
    expect(root.querySelector("#trailers-panel")?.textContent).toContain("The Simpsons");
    expect(root.querySelectorAll("#trailers-panel a svg").length).toBeGreaterThan(0);
    expect(root.querySelectorAll("#trailers-panel button:not([data-nav-rail-end])")).toHaveLength(
      0,
    );
    expect(root.querySelector("#trailers-panel a")?.getAttribute("href")).toStartWith(
      "https://www.youtube.com/watch?v=",
    );
    await act(async () => root.querySelector<HTMLButtonElement>("#popular-tab-tv")?.click());
    await flush();
    expect(browser.history.length).toBe(homeHistoryLength);
    expect(new URL(browser.location.href).searchParams.get("route")).toBe(
      "/?popular=tv&trailers=tv",
    );
    const show = root.querySelector<HTMLAnchorElement>('[data-nav-row="popular"]');
    expect(show?.href).toContain("%2Ftv%2F");
    await act(async () => {
      show?.focus();
      show?.click();
    });
    await flush();
    expect(root.querySelector("#show-title")?.textContent?.length).toBeGreaterThan(0);
    expect(root.textContent).toContain("Series cast");
    expect(root.textContent).toContain("First aired");
    expect(root.querySelector('[data-nav-id="back-to-films"]')).toBeNull();
    await act(async () => {
      const home = root.querySelector<HTMLAnchorElement>('nav [data-nav-id="overview"]');
      home?.focus();
      home?.click();
    });
    expect(root.querySelector("h1")?.id).toBe("home-heading");
    expect(root.querySelector("#popular-tab-tv")?.getAttribute("aria-selected")).toBe("true");
    expect(document.activeElement).toBe(root.querySelector('[aria-label="Preview YouTube"]'));
  } finally {
    if (size) Object.defineProperty(paramsPrototype, "size", size);
    await act(async () => rootView.unmount());
    history.destroy();
    client.clear();
    wire.mockRestore();
    await browser.happyDOM.close();
  }
});

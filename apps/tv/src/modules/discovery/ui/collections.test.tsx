import { expect, spyOn, test } from "bun:test";
import { render } from "preact";
import { act } from "preact/test-utils";
import { Window } from "happy-dom";
import { App } from "../../../App";
import { FileLocationProvider } from "../../../lib/file-location";
import { QueryClient, QueryClientProvider } from "@tanstack/preact-query";
import { mediaResponse } from "../../../testing/media-fixtures";

async function flush() {
  await act(async () => {
    await Bun.sleep(30);
  });
}

test("home categories load titles and trailers, preserve their URL, and route TV cards correctly", async () => {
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
  document.body.append(root);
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
    await flush();
    await flush();
    const homeHistoryLength = browser.history.length;
    const streaming = root.querySelector("#popular-panel")?.textContent;
    expect(streaming).not.toContain("listings in");
    await act(() => root.querySelector<HTMLButtonElement>("#popular-tab-rent")?.click());
    await flush();
    expect(root.querySelector("#popular-panel")?.textContent).not.toBe(streaming);
    expect(root.querySelector("#popular-panel")?.textContent).not.toContain(
      "Rental listings in United States",
    );
    const popularTrailers = root.querySelector("#trailers-panel")?.textContent;
    await act(() => root.querySelector<HTMLButtonElement>("#trailers-tab-tv")?.click());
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
    await act(() => root.querySelector<HTMLButtonElement>("#popular-tab-tv")?.click());
    await flush();
    expect(browser.history.length).toBe(homeHistoryLength);
    expect(new URL(browser.location.href).searchParams.get("route")).toBe(
      "/?popular=tv&trailers=tv",
    );
    const show = root.querySelector<HTMLAnchorElement>('[data-nav-row="popular"]');
    expect(show?.href).toContain("%2Ftv%2F");
    show?.focus();
    await act(() => show?.click());
    await flush();
    expect(root.querySelector("#show-title")?.textContent?.length).toBeGreaterThan(0);
    expect(root.textContent).toContain("Series cast");
    expect(root.textContent).toContain("First aired");
    expect(root.querySelector('[data-nav-id="back-to-films"]')).toBeNull();
    await act(() => {
      const home = root.querySelector<HTMLAnchorElement>('nav [data-nav-id="overview"]');
      home?.focus();
      home?.click();
    });
    expect(root.querySelector("h1")?.id).toBe("home-heading");
    expect(root.querySelector("#popular-tab-tv")?.getAttribute("aria-selected")).toBe("true");
    expect(document.activeElement).toBe(root.querySelector('[aria-label="Preview YouTube"]'));
  } finally {
    await act(() => render(null, root));
    client.clear();
    wire.mockRestore();
    await browser.happyDOM.close();
  }
});

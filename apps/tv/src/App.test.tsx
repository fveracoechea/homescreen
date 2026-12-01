import { expect, spyOn, test } from "bun:test";
import { Window } from "happy-dom";
import { render } from "preact";
import { act } from "preact/test-utils";
import { QueryClient, QueryClientProvider } from "@tanstack/preact-query";
import { App } from "./App";
import { FileLocationProvider } from "./lib/file-location";
import { MediaCatalog } from "./modules/media-catalog/main";
import { mediaResponse } from "./testing/media-fixtures";

async function mount(path = "/") {
  const browser = new Window({
    url: `http://localhost/desktop/index.html?route=${encodeURIComponent(path)}`,
  });
  Object.assign(globalThis, {
    document: browser.document,
    window: browser,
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
  await Promise.all([
    client.fetchQuery(MediaCatalog.discovery({ section: "trending", category: "today" })),
    client.fetchQuery(MediaCatalog.discovery({ section: "trailers", category: "popular" })),
    client.fetchQuery(MediaCatalog.discovery({ section: "popular", category: "streaming" })),
    client.fetchQuery(MediaCatalog.film({ id: "693134" })),
  ]);
  const root = document.createElement("div");
  document.body.append(root);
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
  return {
    browser,
    root,
    client,
    async close() {
      await act(() => render(null, root));
      client.clear();
      wire.mockRestore();
      await browser.happyDOM.close();
    },
  };
}

test.each(["/", "/settings", "/favorites", "/movies/693134", "/tv/213375", "/missing"])(
  "%s returns focus and scroll to the top without changing the location",
  async (path) => {
    const page = await mount(path);
    const scroll = spyOn(page.browser, "scrollTo");
    try {
      const location = window.location.href;
      const button = page.root.querySelector<HTMLButtonElement>(
        'footer [data-nav-id="back-to-top"]',
      );
      expect(button?.textContent).toContain("Go back to the top");
      button?.focus();
      await act(() => button?.click());
      expect(document.activeElement?.getAttribute("data-nav-id")).toBe(
        path === "/settings" ? "settings" : "overview",
      );
      expect(scroll).toHaveBeenLastCalledWith({ top: 0, left: 0, behavior: "instant" });
      expect(window.location.href).toBe(location);
    } finally {
      scroll.mockRestore();
      await page.close();
    }
  },
);

test("a fresh home focuses the first app and accepts directional input", async () => {
  const page = await mount();
  function press(key: string) {
    const event = new window.KeyboardEvent("keydown", { key, bubbles: true, cancelable: true });
    document.activeElement?.dispatchEvent(event);
    return event.defaultPrevented;
  }

  try {
    expect(document.activeElement?.getAttribute("aria-label")).toBe("Preview YouTube");
    expect(press("ArrowRight")).toBe(true);
    expect(document.activeElement?.getAttribute("aria-label")).toBe("Preview Netflix");
    expect(press("Enter")).toBe(false);
  } finally {
    await page.close();
  }
});

test("settings edits pinned apps and shows credits without a companion connection", async () => {
  const page = await mount();
  try {
    expect(page.root.querySelector("h1")?.id).toBe("home-heading");
    await act(() => page.root.querySelector<HTMLAnchorElement>("nav a:nth-child(2)")?.click());
    expect(page.root.querySelector("h1")?.textContent).toBe("Settings");
    expect(page.root.textContent).not.toContain("Not configured");
    expect(page.root.querySelector('[aria-labelledby="credits-heading"]')?.textContent).toContain(
      "This product uses the TMDB API but is not endorsed or certified by TMDB.",
    );
    expect(page.root.querySelector("#add-apps")?.getAttribute("aria-expanded")).toBe("false");
    expect(page.root.querySelector("#app-search") === null).toBe(true);
    await act(() =>
      page.root.querySelector<HTMLButtonElement>('[aria-label="Move Netflix earlier"]')?.click(),
    );
    expect(page.root.querySelector('[aria-label="Pinned apps"] li h3')?.textContent).toBe(
      "Netflix",
    );
    await act(() => page.root.querySelector<HTMLAnchorElement>("nav a")?.click());
    expect(
      page.root.querySelector('[aria-label="Your Apps"] button')?.getAttribute("aria-label"),
    ).toBe("Preview Netflix");
    expect(document.activeElement?.getAttribute("aria-label")).toBe("Preview Netflix");
    expect(page.root.querySelector("#app-search")).toBeNull();
    expect(page.root.textContent).not.toContain("TMDB snapshot");
  } finally {
    await page.close();
  }
});

test("unknown routes preserve Home and Settings navigation", async () => {
  const page = await mount("/unknown");
  try {
    expect(page.root.querySelector("h1")?.textContent).toBe("Screen not found");
    expect(page.root.textContent).toContain("Use Home or Settings to continue.");
    expect(page.root.querySelectorAll("nav a")).toHaveLength(2);
    expect(page.root.querySelector("nav a")?.getAttribute("href")).toBe(
      "http://localhost/desktop/index.html",
    );
  } finally {
    await page.close();
  }
});

test("shell navigation and search-only history preserve content focus memory", async () => {
  const page = await mount();
  try {
    const second = page.root.querySelector<HTMLButtonElement>('[aria-label="Preview Netflix"]');
    second?.focus();
    const id = second?.dataset.navId;
    await act(() => {
      const settings = page.root.querySelector<HTMLAnchorElement>("nav a:nth-child(2)");
      settings?.focus();
      settings?.click();
    });
    expect(document.activeElement?.getAttribute("data-nav-id")).toBe("settings");
    await act(async () => {
      const popped = new Promise<void>((resolve) =>
        page.browser.addEventListener("popstate", () => resolve(), { once: true }),
      );
      page.browser.history.back();
      await popped;
    });
    expect(page.root.querySelector("h1")?.id).toBe("home-heading");
    expect(document.activeElement?.getAttribute("data-nav-id")).toBe(id);
    const remembered = document.activeElement;
    page.browser.history.pushState(null, "", "?route=%2F%3Fsearch%3Donly");
    await act(() => {
      page.browser.dispatchEvent(new page.browser.PopStateEvent("popstate"));
    });
    expect(document.activeElement === remembered).toBe(true);
  } finally {
    await page.close();
  }
});

import "./testing/dom";
import { expect, spyOn, test } from "bun:test";
import { Window } from "happy-dom";
import { createRoot } from "react-dom/client";
import { act } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { RouterProvider } from "@tanstack/react-router";
import { createFileHistory } from "./lib/file-history";
import { createTvRouter } from "./router";
import { Discovery } from "./modules/discovery/main";
import { Movie } from "./modules/movie/main";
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
    client.query(Discovery.queryOptions.rail({ section: "trending", category: "today" })),
    client.query(Discovery.queryOptions.rail({ section: "trailers", category: "popular" })),
    client.query(Discovery.queryOptions.rail({ section: "popular", category: "streaming" })),
    client.query(Movie.queryOptions.detail({ id: "693134" })),
  ]);
  const root = document.createElement("div");
  const rootView = createRoot(root);
  const history = createFileHistory();
  const router = createTvRouter(client, history);
  document.body.append(root);
  await act(async () =>
    rootView.render(
      <QueryClientProvider client={client}>
        <RouterProvider router={router} />
      </QueryClientProvider>,
    ),
  );
  return {
    browser,
    root,
    client,
    async close() {
      await act(async () => rootView.unmount());
      history.destroy();
      client.clear();
      wire.mockRestore();
      await browser.happyDOM.close();
    },
  };
}

test.each(["/", "/settings", "/inputs", "/favorites", "/movies/693134", "/tv/213375", "/missing"])(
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
      await act(async () => button?.click());
      const detail = path.startsWith("/movies/") || path.startsWith("/tv/");
      expect(document.activeElement?.getAttribute("data-nav-id")).toBe(
        detail ? "detail-back" : "screen-tabs",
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

test("webOS relaunch returns from details and restores the Home entry focus", async () => {
  const page = await mount("/movies/693134");
  try {
    expect(document.activeElement?.getAttribute("data-nav-id")).toBe("detail-back");
    await act(async () => document.dispatchEvent(new window.Event("webOSRelaunch")));
    expect(window.location.pathname).toBe("/desktop/index.html");
    expect(new URL(window.location.href).searchParams.has("route")).toBe(false);
    expect(page.root.querySelector("h1")?.id).toBe("home-heading");
    expect(document.activeElement?.getAttribute("aria-label")).toBe("Preview YouTube");
  } finally {
    await page.close();
  }
});

test("the remote Back key traverses within Homescreen and stops at Home", async () => {
  const page = await mount();
  async function back() {
    const event = new window.KeyboardEvent("keydown", {
      keyCode: 461,
      bubbles: true,
      cancelable: true,
    });
    await act(async () => {
      document.activeElement?.dispatchEvent(event);
      await page.browser.happyDOM.whenAsyncComplete();
    });
    expect(event.defaultPrevented).toBe(true);
  }

  try {
    await act(async () =>
      page.root.querySelector<HTMLAnchorElement>("[data-nav-id=settings]")?.click(),
    );
    expect(page.root.querySelector("h1")?.textContent).toBe("Settings");
    await back();
    expect(page.root.querySelector("h1")?.id).toBe("home-heading");
    await back();
    expect(page.root.querySelector("h1")?.id).toBe("home-heading");
  } finally {
    await page.close();
  }
});

test("settings edits pinned apps and opens Credits independently of the media server", async () => {
  const page = await mount();
  try {
    expect(page.root.querySelector("h1")?.id).toBe("home-heading");
    await act(async () =>
      page.root.querySelector<HTMLAnchorElement>("[data-nav-id=settings]")?.click(),
    );
    expect(page.root.querySelector("h1")?.textContent).toBe("Settings");
    expect(page.root.textContent).not.toContain("Not configured");
    expect(page.root.querySelector("#credits-heading")).toBeNull();
    expect(page.root.querySelector("#add-apps")?.getAttribute("aria-expanded")).toBe("false");
    expect(page.root.querySelector("#app-search") === null).toBe(true);
    await act(async () =>
      page.root.querySelector<HTMLButtonElement>('[aria-label="Move Netflix earlier"]')?.click(),
    );
    expect(page.root.querySelector('[aria-label="Pinned apps"] li h3')?.textContent).toBe(
      "Netflix",
    );
    await act(async () =>
      page.root.querySelector<HTMLAnchorElement>("[data-nav-id=settings-credits]")?.click(),
    );
    expect(page.root.querySelector("#favorites-heading")).toBeNull();
    expect(page.root.querySelector('[aria-labelledby="credits-heading"]')?.textContent).toContain(
      "This product uses the TMDB API but is not endorsed or certified by TMDB.",
    );
    await act(async () =>
      page.root.querySelector<HTMLAnchorElement>("[data-nav-id=settings-back-home]")?.click(),
    );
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

test("Settings gives remote directions when no native settings destination is available", async () => {
  const page = await mount("/settings/tv");
  try {
    const settings = page.root.querySelector('[aria-labelledby="tv-settings-heading"]');
    expect(page.root.querySelector("#default-home-heading")?.textContent).toBe("Default Home");
    expect(settings?.textContent).toContain("Hold Settings on your LG remote");
    expect(settings?.textContent).toContain("Sound Out");
    expect(settings?.textContent).toContain("Press Input");
    expect(settings?.textContent).toContain("AirPlay");
    expect(settings?.querySelector("button")).toBeNull();
  } finally {
    await page.close();
  }
});

test("directional focus switches screens and stays in the navigation tabs", async () => {
  const page = await mount();
  const focused = () => document.activeElement?.getAttribute("data-nav-id");
  function move(key: string) {
    document.activeElement?.dispatchEvent(
      new window.KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }),
    );
  }

  try {
    await act(async () => move("ArrowUp"));
    expect(focused()).toBe("screen-tabs");
    expect(page.root.querySelector("h1")?.id).toBe("home-heading");
    await act(async () => move("ArrowRight"));
    expect(focused()).toBe("explore");
    await act(async () => move("ArrowRight"));
    expect(page.root.querySelector("h1")?.textContent).toBe("Settings");
    expect(document.activeElement?.getAttribute("aria-current")).toBe("page");
    expect(focused()).toBe("settings");

    await act(async () => move("ArrowDown"));
    expect(focused()).toBe("settings-pinned-apps");
    await act(async () => move("ArrowRight"));
    expect(focused()).toBe("add-apps");
    await act(async () => move("ArrowLeft"));
    expect(focused()).toBe("settings-pinned-apps");
    await act(async () => move("ArrowUp"));
    expect(focused()).toBe("screen-tabs");
    expect(page.root.querySelector("h1")?.textContent).toBe("Settings");

    await act(async () => move("ArrowLeft"));
    await act(async () => move("ArrowLeft"));
    expect(page.root.querySelector("h1")?.id).toBe("home-heading");
    expect(document.activeElement?.getAttribute("aria-current")).toBe("page");
    expect(focused()).toBe("overview");
  } finally {
    await page.close();
  }
});

test.each(["ArrowLeft", "ArrowRight", "Enter", " ", "click"])(
  "%s on the screen list activates Home when no screen is selected",
  async (input) => {
    const page = await mount("/unknown");
    try {
      const list = page.root.querySelector<HTMLElement>('[role="toolbar"]');
      list?.focus();
      expect(document.activeElement).toBe(list);
      expect(list?.querySelector("[aria-current]")).toBeNull();

      await act(async () => {
        if (input === "click") list?.click();
        else
          list?.dispatchEvent(
            new window.KeyboardEvent("keydown", { key: input, bubbles: true, cancelable: true }),
          );
      });
      expect(page.root.querySelector("h1")?.id).toBe("home-heading");
      expect(document.activeElement?.getAttribute("data-nav-id")).toBe("overview");
    } finally {
      await page.close();
    }
  },
);

test("unknown routes preserve Home and Settings navigation", async () => {
  const page = await mount("/unknown");
  try {
    expect(page.root.querySelector("h1")?.textContent).toBe("Screen not found");
    expect(page.root.textContent).toContain("Use Home or Settings to continue.");
    expect(
      Array.from(page.root.querySelectorAll("nav a"), (link) => link.getAttribute("aria-label")),
    ).toEqual(["Home", "Explore", "Settings", "Inputs"]);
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
    await act(async () => {
      const settings = page.root.querySelector<HTMLAnchorElement>("[data-nav-id=settings]");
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
    await act(async () => {
      page.browser.history.pushState(null, "", "?route=%2F%3Fsearch%3Donly");
      page.browser.dispatchEvent(new page.browser.PopStateEvent("popstate"));
    });
    expect(document.activeElement === remembered).toBe(true);
  } finally {
    await page.close();
  }
});

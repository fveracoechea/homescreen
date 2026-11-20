import { expect, spyOn, test } from "bun:test";
import { Window } from "happy-dom";
import { render } from "preact";
import { act } from "preact/test-utils";
import { QueryClient, QueryClientProvider } from "@tanstack/preact-query";
import { App } from "./App";
import { FileLocationProvider } from "./lib/file-location";
import { HomeControl } from "./modules/home-control/main";

const client = new QueryClient();

test.each(["/", "/settings", "/favorites", "/movies/693134", "/tv/213375", "/missing"])(
  "%s has a footer button that returns focus and scroll to the top",
  async (path) => {
    const browser = new Window({
      url: `file:///desktop/index.html?route=${encodeURIComponent(path)}`,
    });
    Object.assign(globalThis, { document: browser.document, window: browser });
    const root = document.createElement("div");
    document.body.append(root);
    const scroll = spyOn(browser, "scrollTo");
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
      const button = root.querySelector<HTMLButtonElement>('footer [data-nav-id="back-to-top"]');
      const location = window.location.href;
      expect(button?.textContent).toContain("Go back to the top");
      button?.focus();
      await act(() => button?.click());
      expect(document.activeElement?.getAttribute("data-nav-id")).toBe(
        path === "/settings" ? "settings" : "overview",
      );
      expect(scroll).toHaveBeenLastCalledWith({ top: 0, left: 0, behavior: "auto" });
      expect(root.querySelectorAll("footer")).toHaveLength(1);
      expect(window.location.href).toBe(location);
    } finally {
      await act(() => render(null, root));
      client.clear();
      scroll.mockRestore();
      await browser.happyDOM.close();
    }
  },
);

test("a fresh TV home accepts directional input without Tab or pointer focus", async () => {
  const browser = new Window({ url: "file:///desktop/index.html" });
  Object.assign(globalThis, { document: browser.document, window: browser });
  const root = document.createElement("div");
  document.body.append(root);
  function press(key: string) {
    const event = new window.KeyboardEvent("keydown", {
      key,
      bubbles: true,
      cancelable: true,
    });
    document.activeElement?.dispatchEvent(event);
    return event.defaultPrevented;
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
    expect(document.activeElement === document.body).toBe(true);
    expect(root.textContent).not.toContain("not endorsed or certified by TMDB");
    expect(press("ArrowDown")).toBe(true);
    expect(document.activeElement?.getAttribute("data-nav-id")).toBe("featured-details");
    expect(press("ArrowRight")).toBe(true);
    expect(document.activeElement?.getAttribute("data-nav-id")).toBe("browse-films");
    expect(press("Enter")).toBe(false);
    expect(document.activeElement?.getAttribute("data-nav-id")).toBe("browse-films");
  } finally {
    await act(() => render(null, root));
    client.clear();
    await browser.happyDOM.close();
  }
});

test("configured settings show the synthetic response and refresh without blocking navigation", async () => {
  const browser = new Window({ url: "file:///desktop/index.html?route=%2Fsettings" });
  Object.assign(globalThis, { document: browser.document, window: browser });
  const root = document.createElement("div");
  document.body.append(root);
  let requests = 0;
  const wire = spyOn(globalThis, "fetch").mockImplementation(
    Object.assign(
      async () => {
        requests += 1;
        return Response.json({ availability: "available", state: "synthetic idle" });
      },
      { preconnect: globalThis.fetch.preconnect },
    ),
  );
  const scope = HomeControl.createScope(client, {
    mode: "synthetic",
    origin: "https://127.0.0.1:4443",
    credential: "desktop." + "x".repeat(32),
  });
  try {
    await act(async () => {
      render(
        <QueryClientProvider client={client}>
          <FileLocationProvider>
            <App statusScope={scope} />
          </FileLocationProvider>
        </QueryClientProvider>,
        root,
      );
      await new Promise((resolve) => setTimeout(resolve, 40));
    });
    expect(root.textContent).toContain("synthetic idle");
    expect(root.querySelector('[aria-labelledby="credits-heading"]')?.textContent).toContain(
      "This product uses the TMDB API but is not endorsed or certified by TMDB.",
    );
    expect(root.textContent).toContain("Configured synthetic entity");
    expect(requests).toBe(1);
    await act(async () => {
      root.querySelector<HTMLButtonElement>("section button")?.click();
      await new Promise((resolve) => setTimeout(resolve, 40));
    });
    expect(requests).toBe(2);
    await act(() => root.querySelector<HTMLAnchorElement>("nav a")?.click());
    expect(root.querySelector("h1")?.textContent).toBe("Dune: Part Two");
    expect(root.querySelector("h2")?.textContent).toBe("Your Apps");
  } finally {
    render(null, root);
    scope.dispose();
    client.clear();
    wire.mockRestore();
    await browser.happyDOM.close();
  }
});

test("the real shell navigates to honest unconfigured settings without a remote read", async () => {
  const browser = new Window({ url: "file:///desktop/index.html" });
  Object.assign(globalThis, { document: browser.document, window: browser });
  const root = document.createElement("div");
  document.body.append(root);
  let requests = 0;
  const fetch = spyOn(globalThis, "fetch").mockImplementation(
    Object.assign(
      () => {
        requests += 1;
        throw new Error("Unconfigured shell must not fetch");
      },
      { preconnect: globalThis.fetch.preconnect },
    ),
  );
  try {
    await act(() => {
      render(
        <QueryClientProvider client={client}>
          <FileLocationProvider>
            <App />
          </FileLocationProvider>
        </QueryClientProvider>,
        root,
      );
    });
    expect(root.querySelector("h1")?.textContent).toBe("Dune: Part Two");
    expect(root.querySelector("#apps-heading")?.textContent).toBe("Your Apps");
    expect(root.textContent).not.toContain("Edit favorites");
    expect(root.querySelectorAll("input")).toHaveLength(0);
    await act(() => root.querySelector<HTMLAnchorElement>("nav a:nth-child(2)")?.click());
    expect(root.querySelector("h1")?.textContent).toBe("App server settings");
    expect(root.textContent).toContain("Not configured");
    expect(root.textContent).toContain("No status has been requested");
    expect(window.location.search).toBe("?route=%2Fsettings");
    expect(root.querySelector("#favorites-heading")?.textContent).toBe("Pinned apps");
    expect(root.querySelector("#app-search")).not.toBeNull();
    await act(() => root.querySelector<HTMLButtonElement>('[aria-label="Pin Netflix"]')?.click());
    expect(root.querySelector('[aria-label="Pinned apps"] li h3')?.textContent).toBe("Netflix");
    await act(() => root.querySelector<HTMLAnchorElement>("nav a")?.click());
    expect(root.querySelector("#apps-heading")?.textContent).toBe("Your Apps");
    expect(root.querySelector('[aria-label="Your Apps"] button')?.textContent).toBe("NETFLIX");
    expect(root.querySelector("#app-search")).toBeNull();
    expect(client.getQueryCache().getAll()).toHaveLength(0);
    expect(requests).toBe(0);
  } catch (error) {
    expect(error === undefined).toBe(true);
  } finally {
    await act(() => {
      expect(() => render(null, root)).not.toThrow();
    });
    client.clear();
    fetch.mockRestore();
    await browser.happyDOM.close();
  }
});

test("location and visibility own bounded status reads, and unmount removes their listeners", async () => {
  const browser = new Window({ url: "file:///desktop/index.html?route=%2Fsettings" });
  Object.assign(globalThis, { document: browser.document, window: browser });
  const root = document.createElement("div");
  document.body.append(root);
  const added = spyOn(document, "addEventListener");
  const removed = spyOn(document, "removeEventListener");
  let calls = 0;
  let aborts = 0;
  let respond: (response: Response) => void = () => {};
  const wire = spyOn(globalThis, "fetch").mockImplementation(
    Object.assign(
      (input: RequestInfo | URL, init?: RequestInit) =>
        new Promise<Response>((resolve, reject) => {
          calls += 1;
          respond = resolve;
          new Request(input, init).signal.addEventListener("abort", () => {
            aborts += 1;
            reject(new Error("wire cancellation"));
          });
        }),
      { preconnect: globalThis.fetch.preconnect },
    ),
  );
  const scope = HomeControl.createScope(client, {
    mode: "synthetic",
    origin: "https://127.0.0.1:4443",
    credential: "desktop." + "x".repeat(32),
  });
  async function flush() {
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 20));
    });
  }
  async function visibility(value: "hidden" | "visible") {
    Object.defineProperty(document, "visibilityState", { configurable: true, value });
    await act(() => {
      browser.document.dispatchEvent(new browser.Event("visibilitychange"));
    });
    await flush();
  }
  function mount(current: typeof scope) {
    render(
      <QueryClientProvider client={client}>
        <FileLocationProvider>
          <App statusScope={current} />
        </FileLocationProvider>
      </QueryClientProvider>,
      root,
    );
  }
  try {
    Object.defineProperty(document, "visibilityState", { configurable: true, value: "hidden" });
    await act(() => mount(scope));
    await flush();
    expect(calls).toBe(0);
    const visibilitySubscription = added.mock.calls.find(([type]) => type === "visibilitychange");
    expect(visibilitySubscription).toBeDefined();
    await visibility("visible");
    expect(calls).toBe(1);
    await visibility("hidden");
    expect(aborts).toBe(1);
    await visibility("visible");
    expect(calls).toBe(2);
    respond(Response.json({ availability: "available", state: "synthetic visible" }));
    await flush();
    expect(root.textContent).toContain("synthetic visible");
    await visibility("hidden");
    await visibility("visible");
    expect(calls).toBe(2);
    await client.invalidateQueries({ queryKey: scope.options.queryKey, refetchType: "none" });
    await visibility("visible");
    expect(calls).toBe(2);
    browser.history.pushState(null, "", "?route=%2Fsettings%3Flocal%3Done");
    await act(() => {
      browser.dispatchEvent(new browser.PopStateEvent("popstate"));
    });
    await flush();
    expect(calls).toBe(3);
    await act(() => root.querySelector<HTMLAnchorElement>("nav a")?.click());
    await flush();
    expect(aborts).toBe(2);
    await visibility("hidden");
    await visibility("visible");
    expect(calls).toBe(3);
    await act(() => root.querySelector<HTMLAnchorElement>("nav a:nth-child(2)")?.click());
    await flush();
    expect(calls).toBe(4);
    const replacement = HomeControl.createScope(client, {
      mode: "synthetic",
      origin: "https://127.0.0.1:4443",
      credential: "rotated." + "y".repeat(32),
    });
    await act(() => mount(replacement));
    await flush();
    expect(calls).toBe(5);
    const beforeUnmount = aborts;
    await act(() => render(null, root));
    await flush();
    expect(removed).toHaveBeenCalledWith("visibilitychange", visibilitySubscription?.[1]);
    expect(aborts).toBe(beforeUnmount + 1);
    await visibility("hidden");
    await visibility("visible");
    expect(calls).toBe(5);
    replacement.dispose();
  } catch (error) {
    expect(error === undefined).toBe(true);
  } finally {
    render(null, root);
    scope.dispose();
    client.clear();
    wire.mockRestore();
    added.mockRestore();
    removed.mockRestore();
    await browser.happyDOM.close();
  }
});

test("unknown routes preserve local navigation and identify the missing screen", () => {
  const browser = new Window({ url: "file:///desktop/index.html?route=%2Funknown" });
  Object.assign(globalThis, { document: browser.document, window: browser });
  const root = document.createElement("div");
  document.body.append(root);
  try {
    render(
      <QueryClientProvider client={client}>
        <FileLocationProvider>
          <App />
        </FileLocationProvider>
      </QueryClientProvider>,
      root,
    );
    expect(root.querySelector("h1")?.textContent).toBe("Screen not found");
    expect(root.textContent).toContain("Use Home or Settings to continue.");
    expect(root.querySelector("nav")?.getAttribute("aria-label")).toBe("Screens");
    expect(root.querySelectorAll("nav a").length).toBe(2);
    expect(root.querySelector("nav a")?.getAttribute("href")).toBe("file:///desktop/index.html");
    expect(root.querySelector("nav a:nth-child(2)")?.getAttribute("href")).toBe(
      "file:///desktop/index.html?route=%2Fsettings",
    );
    expect(root.querySelector("main")?.id).toBe("main");
    expect(root.querySelector('footer [data-nav-id="back-to-top"]') !== null).toBe(true);
  } finally {
    render(null, root);
  }
});

test("real eager routes preserve content memory across shell clicks and search-only history", async () => {
  const browser = new Window({ url: "file:///desktop/index.html" });
  Object.assign(globalThis, { document: browser.document, window: browser });
  browser.localStorage.setItem(
    "homescreen.launcher.favorites",
    JSON.stringify({
      version: 1,
      favorites: [
        { name: "Same", appId: 'app.[a]"#b:c\\d' },
        { name: "Same", appId: "app.second" },
      ],
    }),
  );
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
    root.querySelector<HTMLAnchorElement>("nav a")?.focus();
    function arrow(key: string) {
      document.activeElement?.dispatchEvent(
        new window.KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }),
      );
    }
    arrow("ArrowRight");
    expect(document.activeElement?.getAttribute("data-nav-id")).toBe("settings");
    arrow("ArrowDown");
    expect(document.activeElement?.getAttribute("data-nav-id")).toBe("featured-details");
    arrow("ArrowUp");
    expect(document.activeElement?.getAttribute("data-nav-id")).toBe("overview");
    const remove = root.querySelectorAll<HTMLButtonElement>('[data-nav-action="preview"]')[1];
    remove?.focus();
    expect(remove?.dataset.navId).toBe('["app.second","preview"]');
    await act(() => {
      root.querySelectorAll<HTMLAnchorElement>("nav a")[1]?.focus();
      root.querySelectorAll<HTMLAnchorElement>("nav a")[1]?.click();
    });
    expect(document.activeElement?.getAttribute("data-nav-id")).toBe("settings");
    browser.history.pushState(null, "", "?route=%2F");
    await act(() => {
      browser.dispatchEvent(new browser.PopStateEvent("popstate"));
    });
    expect(root.querySelector("h1")?.textContent).toBe("Dune: Part Two");
    expect(document.activeElement?.getAttribute("data-nav-id")).toBe('["app.second","preview"]');
    const remembered = document.activeElement;
    browser.history.pushState(null, "", "?route=%2F%3Fsearch%3Donly");
    await act(() => {
      browser.dispatchEvent(new browser.PopStateEvent("popstate"));
    });
    expect(document.activeElement === remembered).toBe(true);
    const first = root.querySelector<HTMLButtonElement>('[data-nav-action="preview"]');
    expect(first?.dataset.navId).toBe(JSON.stringify(['app.[a]"#b:c\\d', "preview"]));
    await act(() => {
      const settings = root.querySelectorAll<HTMLAnchorElement>("nav a")[1];
      settings?.focus();
      settings?.dispatchEvent(new window.KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
      settings?.click();
    });
    expect(root.querySelector("h1")?.textContent).toBe("App server settings");
    expect(document.activeElement?.getAttribute("data-nav-id")).toBe("settings");
  } finally {
    render(null, root);
    client.clear();
    await browser.happyDOM.close();
  }
});

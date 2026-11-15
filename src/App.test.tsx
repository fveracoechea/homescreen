import { expect, spyOn, test } from "bun:test";
import { Window } from "happy-dom";
import { render } from "preact";
import { act } from "preact/test-utils";
import { QueryClient, QueryClientProvider } from "@tanstack/preact-query";
import { App } from "./App";
import { FileLocationProvider } from "./lib/file-location";
import { HomeControl } from "./modules/home-control/main";

const client = new QueryClient();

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
    expect(root.textContent).toContain("Configured synthetic entity");
    expect(requests).toBe(1);
    await act(async () => {
      root.querySelector<HTMLButtonElement>("section button")?.click();
      await new Promise((resolve) => setTimeout(resolve, 40));
    });
    expect(requests).toBe(2);
    await act(() => root.querySelector<HTMLAnchorElement>("nav a")?.click());
    expect(root.querySelector("h1")?.textContent).toBe("Overview");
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
    expect(root.querySelector("h1")?.textContent).toBe("Overview");
    await act(() => root.querySelector("button")?.click());
    expect(root.querySelector("h1")?.textContent).toBe("Companion settings");
    expect(root.textContent).toContain("Not configured");
    expect(root.textContent).toContain("No status has been requested");
    expect(window.location.search).toBe("?route=%2Fsettings");
    expect(client.getQueryCache().getAll()).toHaveLength(0);
    expect(requests).toBe(0);
  } finally {
    await act(() => render(null, root));
    client.clear();
    fetch.mockRestore();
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
    expect(root.textContent).toContain("Use Overview or Companion settings to continue.");
    expect(root.querySelector("nav")?.getAttribute("aria-label")).toBe("Screens");
    expect(root.querySelectorAll("nav a").length).toBe(2);
    expect(root.querySelector("nav a")?.getAttribute("href")).toBe("file:///desktop/index.html");
    expect(root.querySelector("nav a:nth-child(2)")?.getAttribute("href")).toBe(
      "file:///desktop/index.html?route=%2Fsettings",
    );
    expect(root.querySelector("main")?.id).toBe("main");
    expect(root.querySelector("footer")?.textContent).toBe(
      "Desktop preview. TV integration is not available.",
    );
  } finally {
    render(null, root);
  }
});

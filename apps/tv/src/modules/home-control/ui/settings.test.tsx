import { expect, spyOn, test } from "bun:test";
import render from "preact-render-to-string";
import { render as mount } from "preact";
import { act } from "preact/test-utils";
import { Window } from "happy-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/preact-query";
import { Settings } from "./settings";
import { HomeControl } from "../main";
import { App } from "../../../App";
import { FileLocationProvider } from "../../../lib/file-location";

const client = new QueryClient();
const config = {
  mode: "synthetic",
  origin: "https://127.0.0.1:4443",
  credential: "desktop." + "x".repeat(32),
};
async function flush() {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 20));
  });
}

test("the settings section has a visible accessible heading and no action controls", () => {
  const html = render(<Settings />);
  expect(html).toContain('aria-labelledby="settings-title"');
  expect(html).toContain('<h1 id="settings-title">App server settings</h1>');
  expect(html).toContain("Not configured");
  expect(html).toContain(
    "No status has been requested. This preview does not connect to Home Assistant or a TV helper.",
  );
  expect(html).toContain("App server setup is not available in this desktop preview.");
  expect(html).not.toContain("<button");
});

test("real settings preserve response text during refresh and expose pending, unavailable and cancelled feedback", async () => {
  const browser = new Window({ url: "file:///desktop/index.html?route=%2Fsettings" });
  Object.assign(globalThis, { document: browser.document, window: browser });
  const root = document.createElement("div");
  document.body.append(root);
  let respond: (response: Response) => void = () => {};
  const wire = spyOn(globalThis, "fetch").mockImplementation(
    Object.assign(
      (input: RequestInfo | URL, init?: RequestInit) =>
        new Promise<Response>((resolve, reject) => {
          respond = resolve;
          new Request(input, init).signal.addEventListener("abort", () =>
            reject(new Error("wire cancellation")),
          );
        }),
      { preconnect: globalThis.fetch.preconnect },
    ),
  );
  const scope = HomeControl.createScope(client, config);
  try {
    await act(() =>
      mount(
        <QueryClientProvider client={client}>
          <FileLocationProvider>
            <App statusScope={scope} />
          </FileLocationProvider>
        </QueryClientProvider>,
        root,
      ),
    );
    await flush();
    expect(root.textContent).toContain("Loading status…");
    expect(root.textContent).not.toContain("Unavailable");
    expect(root.querySelector<HTMLButtonElement>("section button")?.disabled).toBe(true);
    expect(root.querySelector("section button")?.getAttribute("aria-busy")).toBe("true");
    expect(root.querySelector("section button")?.getAttribute("aria-label")).toBe("Refresh status");
    expect(root.querySelector("section button")?.getAttribute("data-nav-id")).toBe(
      "status-refresh",
    );
    expect(root.querySelector("section button")?.getAttribute("data-nav-fallback")).toBe("content");
    expect(root.querySelector("section button")?.getAttribute("data-nav-row")).toBe(
      "status-refresh",
    );
    expect(root.querySelector("section button")?.textContent).toBe("Refresh status");
    expect(root.querySelector('section button [aria-hidden="true"] svg') !== null).toBe(true);
    expect(root.querySelector("[role=alert]")).toBeNull();
    respond(Response.json({ availability: "available", state: "synthetic idle" }));
    await flush();
    expect(root.textContent).toContain("Available");
    expect(root.textContent).toContain("synthetic idle");
    expect(root.textContent).not.toContain("Loading status");
    expect(root.textContent).not.toContain("No current response");
    expect(root.querySelector<HTMLButtonElement>("section button")?.disabled).toBe(false);
    await act(() => root.querySelector<HTMLButtonElement>("section button")?.click());
    await flush();
    expect(root.textContent).toContain("Refreshing status…");
    expect(root.textContent).toContain("synthetic idle");
    respond(Response.json({ availability: "unavailable" }));
    await flush();
    expect(root.textContent).toContain("Unavailable");
    expect(root.textContent).not.toContain("synthetic idle");
    expect(root.textContent).not.toContain("Refreshing status");
    expect(root.querySelector("[role=alert]")).toBeNull();
    scope.dispose();
    const empty = HomeControl.createScope(client, config);
    await act(() =>
      mount(
        <QueryClientProvider client={client}>
          <FileLocationProvider>
            <App statusScope={empty} />
          </FileLocationProvider>
        </QueryClientProvider>,
        root,
      ),
    );
    await flush();
    await empty.cancel();
    await flush();
    expect(root.textContent).toContain("No current response. Refresh status to read again.");
    expect(root.textContent).not.toContain("Loading status");
    expect(root.querySelector<HTMLButtonElement>("section button")?.disabled).toBe(false);
    empty.dispose();
  } finally {
    mount(null, root);
    scope.dispose();
    client.clear();
    wire.mockRestore();
    await browser.happyDOM.close();
  }
});

test("real settings distinguish rejected access from a failed refresh and conceal previous successful data", async () => {
  const browser = new Window({ url: "file:///desktop/index.html?route=%2Fsettings" });
  Object.assign(globalThis, { document: browser.document, window: browser });
  const root = document.createElement("div");
  document.body.append(root);
  let status = 401;
  const wire = spyOn(globalThis, "fetch").mockImplementation(
    Object.assign(
      async () =>
        status === 200
          ? Response.json({ availability: "available", state: "synthetic idle" })
          : new Response("private wire payload", { status }),
      { preconnect: globalThis.fetch.preconnect },
    ),
  );
  const scope = HomeControl.createScope(client, config);
  try {
    await act(() =>
      mount(
        <QueryClientProvider client={client}>
          <FileLocationProvider>
            <App statusScope={scope} />
          </FileLocationProvider>
        </QueryClientProvider>,
        root,
      ),
    );
    await flush();
    expect(root.querySelector("[role=alert]")?.textContent).toBe(
      "Access rejected. The fixture credential or origin was denied.",
    );
    expect(root.textContent).not.toContain("private wire payload");
    expect(root.textContent).not.toContain("Unavailable");
    status = 200;
    await act(() => root.querySelector<HTMLButtonElement>("section button")?.click());
    await flush();
    expect(root.textContent).toContain("synthetic idle");
    expect(root.querySelector("[role=alert]")).toBeNull();
    status = 500;
    await act(() => root.querySelector<HTMLButtonElement>("section button")?.click());
    await flush();
    expect(root.querySelector("[role=alert]")?.textContent).toBe(
      "Status read failed. Check the isolated app server fixture, then refresh.",
    );
    expect(root.textContent).not.toContain("synthetic idle");
    expect(root.querySelector<HTMLButtonElement>("section button")?.disabled).toBe(false);
  } finally {
    mount(null, root);
    scope.dispose();
    client.clear();
    wire.mockRestore();
    await browser.happyDOM.close();
  }
});

test("a hidden initial settings mount observes Query without starting an automatic read", async () => {
  const browser = new Window({ url: "file:///desktop/index.html?route=%2Fsettings" });
  Object.assign(globalThis, { document: browser.document, window: browser });
  Object.defineProperty(document, "visibilityState", { configurable: true, value: "hidden" });
  const root = document.createElement("div");
  document.body.append(root);
  let calls = 0;
  const wire = spyOn(globalThis, "fetch").mockImplementation(
    Object.assign(
      async () => {
        calls += 1;
        return Response.json({ availability: "unavailable" });
      },
      { preconnect: globalThis.fetch.preconnect },
    ),
  );
  const scope = HomeControl.createScope(client, config);
  try {
    await act(() =>
      mount(
        <QueryClientProvider client={client}>
          <FileLocationProvider>
            <App statusScope={scope} />
          </FileLocationProvider>
        </QueryClientProvider>,
        root,
      ),
    );
    await flush();
    expect(calls).toBe(0);
    expect(root.textContent).toContain("No current response");
    expect(root.textContent).not.toContain("Loading status");
    Object.defineProperty(document, "visibilityState", { configurable: true, value: "visible" });
    await act(() => {
      browser.document.dispatchEvent(new browser.Event("visibilitychange"));
    });
    await flush();
    expect(calls).toBe(1);
    expect(root.textContent).toContain("Unavailable");
  } finally {
    mount(null, root);
    scope.dispose();
    client.clear();
    wire.mockRestore();
    await browser.happyDOM.close();
  }
});

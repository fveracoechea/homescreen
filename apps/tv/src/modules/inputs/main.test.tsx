import "../../testing/dom";
import { expect, test } from "bun:test";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Window } from "happy-dom";
import { act } from "react";
import { createRoot } from "react-dom/client";

test("Inputs updates from webOS, keeps focus usable, and refreshes on return", async () => {
  const browser = new Window({ url: "file:///apps/index.html" });
  const subscriptions: ((message: string) => void)[] = [];
  const launches: unknown[] = [];
  const cancelled: string[] = [];
  Object.assign(browser, {
    PalmSystem: {},
    PalmServiceBridge: class {
      onservicecallback = (_reply: string) => {};
      uri = "";
      call(uri: string, parameters: string) {
        this.uri = uri;
        if (uri.endsWith("/getInfo"))
          this.onservicecallback(
            '{"returnValue":true,"apiVersion":2,"root":true,"permitted":true}',
          );
        else if (uri.endsWith("/listInputs")) subscriptions.push(this.onservicecallback);
        else if (uri.endsWith("/launch")) {
          launches.push(JSON.parse(parameters));
          this.onservicecallback('{"returnValue":false}');
        } else this.onservicecallback('{"returnValue":false}');
      }
      cancel() {
        cancelled.push(this.uri);
      }
    },
  });
  Object.assign(globalThis, { document: browser.document, window: browser });
  const { Inputs } = await import("./main");
  const client = new QueryClient();
  const root = document.createElement("div");
  const view = createRoot(root);
  document.body.append(root);
  const deck = {
    id: "com.webos.app.hdmi4",
    inputId: "HDMI_4",
    label: "Deck",
    params: { id: "uniqueId", value: "74001" },
    connected: true,
  };
  const receiver = {
    id: "com.webos.app.hdmi3",
    inputId: "HDMI_3",
    label: "Receiver",
    params: {},
    connected: true,
    signal: false,
    activate: false,
  };

  function snapshot(index: number, inputs: object[]) {
    return act(async () => {
      const respond = subscriptions[index];
      if (!respond) throw new Error("No native subscription");
      respond(JSON.stringify({ returnValue: true, subscribed: true, inputs }));
    });
  }

  function button(name: string) {
    const target = [...root.querySelectorAll<HTMLButtonElement>("button")].find((node) =>
      node.textContent?.startsWith(name),
    );
    if (!target) throw new Error(`Missing ${name} button`);
    return target;
  }

  async function waitForRender<Value>(read: () => Value) {
    const deadline = performance.now() + 1000;
    while (true) {
      try {
        return read();
      } catch (failure) {
        if (performance.now() >= deadline) throw failure;
        await act(async () => Bun.sleep(1));
      }
    }
  }

  async function visibility(hidden: boolean) {
    Object.defineProperty(browser.document, "hidden", { configurable: true, value: hidden });
    await act(async () => {
      browser.document.dispatchEvent(new browser.Event("visibilitychange"));
    });
  }

  try {
    await act(async () =>
      view.render(
        <QueryClientProvider client={client}>
          <Inputs.UI.View />
        </QueryClientProvider>,
      ),
    );
    await snapshot(0, [
      deck,
      { ...deck, id: "com.webos.app.hdmi.old", label: "Previous device", params: {} },
      receiver,
    ]);
    const deckButton = await waitForRender(() => button("Deck"));
    expect(deckButton.textContent).toContain("Connected");
    expect(deckButton.textContent).toContain("Signal unknown");
    expect(button("Receiver").textContent).toContain("No signal");
    expect(root.textContent).not.toContain("Previous device");
    await act(async () => {
      deckButton.focus();
      deckButton.click();
    });
    await waitForRender(() => expect(root.textContent).toContain("Could not switch to Deck"));
    expect(launches).toEqual([
      { id: "com.webos.app.hdmi4", params: { id: "uniqueId", value: "74001" } },
    ]);
    await snapshot(0, [receiver, { ...deck, connected: false, signal: false }]);
    await waitForRender(() => expect(deckButton.textContent).toContain("Disconnected"));
    expect(button("Deck")).toBe(deckButton);
    expect(document.activeElement).toBe(deckButton);
    await snapshot(0, [receiver]);
    await waitForRender(() => expect(document.activeElement).toBe(button("Open TV input picker")));
    await visibility(true);
    await visibility(false);
    expect(subscriptions).toHaveLength(2);
    await snapshot(1, [{ ...deck, signal: true, activate: true }]);
    await waitForRender(() => expect(button("Deck").textContent).toContain("In use"));
    const pin = button("Pin to Home");
    const beforeRefresh = browser.localStorage.getItem("homescreen.launcher.favorites");
    await act(async () => {
      button("Refresh inputs").click();
      button("Deck").click();
      pin.click();
    });
    expect(launches).toHaveLength(1);
    expect(browser.localStorage.getItem("homescreen.launcher.favorites")).toBe(beforeRefresh);
    expect(button("Pin to Home")).toBe(pin);
    expect(pin.disabled).toBe(true);
    expect(button("Deck").disabled).toBe(true);
    expect(root.textContent).toContain("Refreshing HDMI inputs");

    await snapshot(1, [receiver]);
    await act(async () => {
      subscriptions[1]?.('{"returnValue":false,"errorCode":"noPermission"}');
    });
    expect(root.textContent).toContain("Refreshing HDMI inputs");
    expect(root.textContent).not.toContain("Receiver");
    expect(pin.disabled).toBe(true);
    await snapshot(2, [deck]);
    await waitForRender(() => expect(pin.disabled).toBe(false));

    pin.focus();
    await act(async () => {
      subscriptions[2]?.('{"returnValue":false,"errorCode":"noPermission"}');
    });
    await waitForRender(() => expect(root.textContent).toContain("Could not refresh HDMI inputs"));
    expect(document.activeElement).toBe(button("Open TV input picker"));
    expect(pin.disabled).toBe(true);
    expect(button("Deck").disabled).toBe(true);
    await act(async () => {
      button("Deck").click();
      pin.click();
    });
    expect(launches).toHaveLength(1);
    expect(browser.localStorage.getItem("homescreen.launcher.favorites")).toBe(beforeRefresh);
    await act(async () => {
      button("Open TV input picker").click();
    });
    await waitForRender(() => expect(root.textContent).toContain("Press Input on your remote"));
    await act(async () => button("Refresh inputs").click());
    await snapshot(3, []);
    await waitForRender(() =>
      expect(root.textContent).toContain("The TV reported no HDMI inputs."),
    );
    await act(async () => button("Refresh inputs").click());
    expect(root.textContent).toContain("Refreshing HDMI inputs");
    expect(root.textContent).not.toContain("Checking HDMI inputs");
    expect(cancelled.filter((uri) => uri.endsWith("/listInputs"))).toHaveLength(4);
  } finally {
    await act(async () => view.unmount());
    client.clear();
    await browser.happyDOM.close();
  }
});

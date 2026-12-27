import "../../testing/dom";
import { expect, test } from "bun:test";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Window } from "happy-dom";
import { act } from "react";
import { createRoot } from "react-dom/client";

test("Inputs pins a console into Home order and Home opens it using current discovery", async () => {
  const browser = new Window({ url: "file:///apps/index.html" });
  const key = "homescreen.launcher.favorites";
  const legacy =
    '{"version":1,"favorites":[{"name":"My Moonlight","appId":"com.limelight.webos"}]}';
  browser.localStorage.setItem(key, legacy);
  const consoleInput = {
    inputId: "HDMI_1",
    id: "com.webos.app.hdmi1",
    label: "Console",
    connected: true,
    params: { id: "uniqueId", value: "17" },
  };
  let replyToInputs = (_message: string) => {};
  const launches: unknown[] = [];

  function publish(inputs: object[]) {
    replyToInputs(JSON.stringify({ returnValue: true, subscribed: true, inputs }));
  }

  Object.assign(browser, {
    PalmSystem: {},
    WebOSServiceBridge: class {
      onservicecallback = (_message: string) => {};
      call(uri: string, parameters: string) {
        const method = uri.slice(uri.lastIndexOf("/") + 1);
        if (method === "listInputs") {
          replyToInputs = this.onservicecallback;
          publish([consoleInput]);
          return;
        }
        if (method === "launch") launches.push(JSON.parse(parameters));
        const replies: Record<string, object> = {
          getInfo: { apiVersion: 3, root: true, permitted: true },
          listApps: { subscribed: true, apps: [] },
          listLaunchPoints: { subscribed: true, launchPoints: [] },
          getAppLoadStatus: { exist: true },
        };
        this.onservicecallback(JSON.stringify({ returnValue: true, ...replies[method] }));
      }
      cancel() {}
    },
  });
  Object.assign(globalThis, { document: browser.document, window: browser });
  const { Launcher } = await import("./main");
  const { Inputs } = await import("../inputs/main");
  const queryClient = new QueryClient();
  const root = document.createElement("div");
  document.body.append(root);
  let view = createRoot(root);

  async function render(editor = true) {
    await act(async () => view.render(editor ? <Launcher.UI.Favorites /> : <Launcher.UI.Apps />));
  }

  async function click(selector: string) {
    const button = root.querySelector<HTMLButtonElement>(selector);
    expect(button, root.textContent ?? "").not.toBeNull();
    await act(async () => {
      button?.focus();
      button?.click();
    });
  }

  function names() {
    return [...root.querySelectorAll("ol h3")].map((name) => name.textContent);
  }

  try {
    await render();
    expect(names()).toEqual(["My Moonlight"]);
    expect(browser.localStorage.getItem(key)).toBe(legacy);
    await click("#add-apps");
    expect(root.querySelector('[aria-label="Pin Console"]')).toBeNull();
    await act(async () =>
      view.render(
        <QueryClientProvider client={queryClient}>
          <Inputs.UI.View />
        </QueryClientProvider>,
      ),
    );
    await act(async () => Bun.sleep(10));
    await click('[aria-label="Pin Console"]');
    expect(document.activeElement?.getAttribute("aria-label")).toBe("Rename Console");
    await click('[aria-label="Rename Console"]');
    const draft = root.querySelector<HTMLInputElement>('[aria-label="Display name"]');
    if (!draft) throw new Error("Missing HDMI rename field");
    draft.value = "Game console";
    await act(async () => browser.document.dispatchEvent(new browser.Event("webOSRelaunch")));
    expect(document.activeElement).toBe(draft);
    expect(draft.value).toBe("Game console");
    await click('button[type="submit"]');
    expect(root.textContent).toContain("HDMI shortcut renamed.");
    await click('[aria-label="Rename Game console"]');
    const next = root.querySelector<HTMLInputElement>('[aria-label="Display name"]');
    if (!next) throw new Error("Missing HDMI rename field");
    next.value = "";
    await click('button[type="submit"]');
    expect(root.textContent).toContain("Display name must be 1–80 characters");
    expect(root.textContent).not.toContain("HDMI shortcut renamed.");
    await render();
    expect(names()).toEqual(["My Moonlight", "Game console"]);
    expect(root.querySelector('[aria-label="Pin Console"]')).toBeNull();
    await click('[aria-label="Move Game console earlier"]');
    expect(names()).toEqual(["Game console", "My Moonlight"]);
    await act(async () => view.unmount());
    view = createRoot(root);
    await render();
    expect(names()).toEqual(["Game console", "My Moonlight"]);
    await render(false);
    await act(async () => Bun.sleep(10));
    const tile = root.querySelector<HTMLButtonElement>('[aria-label="Open Game console"]');
    expect(tile).not.toBeNull();
    tile?.focus();
    await act(async () => {
      publish([{ ...consoleInput, connected: false }]);
      await Bun.sleep(10);
    });
    expect(root.textContent).toContain("HDMI input disconnected");
    await click('[aria-label="Open Game console"]');
    expect(launches).toEqual([]);
    expect(document.activeElement).toBe(tile);
    await act(async () => {
      publish([]);
      await Bun.sleep(10);
    });
    expect(root.textContent).toContain("HDMI input unavailable");
    await act(async () => {
      publish([
        {
          ...consoleInput,
          id: "com.webos.app.hdmi.new",
          label: "New device",
          params: { id: "uniqueId", value: "52" },
        },
      ]);
      await Bun.sleep(10);
    });
    await click('[aria-label="Open Game console"]');
    expect(launches).toEqual([
      { id: "com.webos.app.hdmi.new", params: { id: "uniqueId", value: "52" } },
    ]);
    const saved = browser.localStorage.getItem(key);
    await act(async () => {
      replyToInputs('{"returnValue":false,"errorCode":"noPermission"}');
      await Bun.sleep(10);
    });
    expect(root.textContent).toContain("HDMI input unavailable");
    await click('[aria-label="Open Game console"]');
    expect(launches).toHaveLength(1);
    expect(browser.localStorage.getItem(key)).toBe(saved);
    await render();
    await click('[aria-label="Unpin Game console"]');
    expect(names()).toEqual(["My Moonlight"]);
  } finally {
    await act(async () => view.unmount());
    queryClient.clear();
    await browser.happyDOM.close();
  }
});

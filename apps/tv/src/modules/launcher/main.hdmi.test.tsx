import "../../testing/dom";
import { expect, spyOn, test } from "bun:test";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Window } from "happy-dom";
import { act } from "react";
import { createRoot } from "react-dom/client";

interface RenderOptions {
  editor?: boolean;
  inputs?: boolean;
  apps?: boolean;
}

interface SnapshotActivation {
  inputs: object[];
  button: HTMLButtonElement;
}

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
  const watches: ((message: string) => void)[] = [];
  let cancelled = 0;
  const launches: unknown[] = [];

  function publish(inputs: object[]) {
    const reply = watches.at(-1);
    if (!reply) throw new Error("No native subscription");
    reply(JSON.stringify({ returnValue: true, subscribed: true, inputs }));
  }

  async function publishBeforeClick(activation: SnapshotActivation) {
    const { inputs, button } = activation;
    await act(async () => {
      const schedule = globalThis.setImmediate;
      const clicked = Promise.withResolvers<void>();
      const timer = spyOn(globalThis, "setImmediate").mockImplementationOnce(
        new Proxy(schedule, {
          apply(target, _receiver, args: [() => void]) {
            return target(() => {
              args[0]();
              button.click();
              clicked.resolve();
            });
          },
        }),
      );
      try {
        publish(inputs);
      } finally {
        timer.mockRestore();
      }
      await clicked.promise;
    });
  }

  Object.assign(browser, {
    PalmSystem: {},
    WebOSServiceBridge: class {
      onservicecallback = (_message: string) => {};
      method = "";
      call(uri: string, parameters: string) {
        const method = uri.slice(uri.lastIndexOf("/") + 1);
        this.method = method;
        if (method === "listInputs") {
          watches.push(this.onservicecallback);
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
      cancel() {
        if (this.method === "listInputs") cancelled++;
      }
    },
  });
  Object.assign(globalThis, { document: browser.document, window: browser });
  const { Launcher } = await import("./main");
  const { Inputs } = await import("../inputs/main");
  const queryClient = new QueryClient();
  const root = document.createElement("div");
  document.body.append(root);
  let view = createRoot(root);

  async function render(options?: RenderOptions) {
    const { editor = true, inputs = false, apps = !editor } = options ?? {};
    await act(async () =>
      view.render(
        <QueryClientProvider client={queryClient}>
          {editor && <Launcher.UI.Favorites />}
          {inputs && <Inputs.UI.View />}
          {apps && <Launcher.UI.Apps />}
        </QueryClientProvider>,
      ),
    );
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
    await render({ editor: false, inputs: true, apps: false });
    const previous = { ...consoleInput, label: "Previous console" };
    await act(async () => publish([previous]));
    const pin = root.querySelector<HTMLButtonElement>('[aria-label="Pin Previous console"]');
    if (!pin) throw new Error("Missing pin button for the previous snapshot");
    pin.focus();
    await publishBeforeClick({ inputs: [consoleInput, previous], button: pin });
    expect(document.activeElement?.getAttribute("aria-label")).toBe("Rename Console");
    expect(JSON.parse(browser.localStorage.getItem(key) ?? "null")).toMatchObject({
      favorites: [
        { name: "My Moonlight", appId: "com.limelight.webos" },
        { name: "Console", inputId: "HDMI_1" },
      ],
    });
    const input = [...root.querySelectorAll<HTMLButtonElement>("button")].find((button) =>
      button.textContent?.startsWith("Console"),
    );
    if (!input) throw new Error("Missing Console input button");
    await publishBeforeClick({
      inputs: [
        { ...consoleInput, id: "com.webos.app.hdmi.update", params: { value: "44" } },
        consoleInput,
      ],
      button: input,
    });
    expect(launches.splice(0)).toEqual([
      { id: "com.webos.app.hdmi.update", params: { value: "44" } },
    ]);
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
    await render({ editor: false });
    await act(async () => Bun.sleep(10));
    const watchCount = watches.length;
    const priorCancellations = cancelled;
    await render({ editor: false, inputs: true });
    expect(watches).toHaveLength(watchCount);
    await render({ editor: false, inputs: true, apps: false });
    expect(cancelled).toBe(priorCancellations);
    await render({ editor: false, inputs: true });
    expect(watches).toHaveLength(watchCount);
    await render({ editor: false });
    expect(cancelled).toBe(priorCancellations);
    const currentTile = root.querySelector<HTMLButtonElement>('[aria-label="Open Game console"]');
    if (!currentTile) throw new Error("Missing HDMI tile");
    currentTile.focus();
    await act(async () => {
      browser.dispatchEvent(new browser.Event("pagehide"));
      currentTile.click();
    });
    expect(launches).toEqual([]);
    expect(cancelled).toBe(priorCancellations + 1);
    expect(root.textContent).toContain("HDMI input unavailable");
    await act(async () => browser.dispatchEvent(new browser.Event("pageshow")));
    expect(watches).toHaveLength(watchCount + 1);
    await act(async () => {
      publish([{ ...consoleInput, connected: false }]);
      await Bun.sleep(10);
    });
    expect(root.textContent).toContain("HDMI input disconnected");
    await click('[aria-label="Open Game console"]');
    expect(launches).toEqual([]);
    expect(document.activeElement).toBe(currentTile);
    await act(async () => {
      publish([]);
      await Bun.sleep(10);
    });
    expect(root.textContent).toContain("HDMI input unavailable");
    await act(async () => publish([consoleInput]));
    expect(currentTile.getAttribute("aria-disabled")).toBe("false");
    await act(async () => publish([{ ...consoleInput, connected: false }, consoleInput]));
    expect(root.textContent).toContain("HDMI input disconnected");
    await click('[aria-label="Open Game console"]');
    expect(launches).toEqual([]);

    const replacement = {
      inputId: consoleInput.inputId,
      id: "com.webos.app.hdmi.new",
      label: "New device",
      params: { id: "uniqueId", value: "52" },
    };
    await act(async () => publish([consoleInput]));
    await publishBeforeClick({ inputs: [replacement, consoleInput], button: currentTile });
    expect(launches).toEqual([]);
    await click('[aria-label="Open Game console"]');
    expect(launches).toEqual([
      { id: "com.webos.app.hdmi.new", params: { id: "uniqueId", value: "52" } },
    ]);
    const saved = browser.localStorage.getItem(key);
    await act(async () => {
      watches.at(-1)?.('{"returnValue":false,"errorCode":"noPermission"}');
      await Bun.sleep(10);
    });
    expect(root.textContent).toContain("HDMI input unavailable");
    await click('[aria-label="Open Game console"]');
    expect(launches).toHaveLength(1);
    expect(browser.localStorage.getItem(key)).toBe(saved);
    await act(async () => browser.document.dispatchEvent(new browser.Event("webOSRelaunch")));
    const beforeLeavingHome = cancelled;
    await render();
    expect(cancelled).toBe(beforeLeavingHome + 1);
    const afterLeavingHome = watches.length;
    await act(async () => browser.dispatchEvent(new browser.Event("pageshow")));
    expect(watches).toHaveLength(afterLeavingHome);
    await click('[aria-label="Unpin Game console"]');
    expect(names()).toEqual(["My Moonlight"]);
  } finally {
    await act(async () => view.unmount());
    queryClient.clear();
    await browser.happyDOM.close();
  }
});

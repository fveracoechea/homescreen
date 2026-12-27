import "../../testing/dom";
import { expect, test } from "bun:test";
import { Window } from "happy-dom";
import { act } from "react";
import { createRoot } from "react-dom/client";

test("the native Launcher catalog follows installed app changes and keeps launch working after a bad refresh", async () => {
  const browser = new Window({ url: "file:///apps/index.html" });
  const appId = "com.limelight.webos";
  const icon =
    "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aX+QAAAAASUVORK5CYII=";
  const moonlight = {
    id: appId,
    title: "Moonlight TV",
    visible: true,
    systemApp: false,
    largeIcon: "icon.png",
  };
  const unknown = { id: "unknown", title: "Unclassified", visible: true, removable: true };
  let sendApps = (_message: string) => {};
  let iconReads = 0;
  const launches: unknown[] = [];
  const stopped: string[] = [];
  Object.assign(browser, {
    PalmSystem: {},
    WebOSServiceBridge: class {
      onservicecallback = (_message: string) => {};
      method = "";
      call(uri: string, parameters: string) {
        this.method = uri.slice(uri.lastIndexOf("/") + 1);
        switch (this.method) {
          case "listApps":
            sendApps = this.onservicecallback;
            publish([moonlight, unknown, { ...moonlight, id: "com.homescreen.launcher" }]);
            break;
          case "listLaunchPoints":
            this.onservicecallback('{"returnValue":true,"subscribed":true,"launchPoints":[]}');
            break;
          case "getInfo":
            this.onservicecallback(
              '{"returnValue":true,"apiVersion":3,"root":true,"permitted":true}',
            );
            break;
          case "getIcons":
            iconReads += 1;
            this.onservicecallback(
              JSON.stringify({
                returnValue: true,
                icons: [{ dataUrl: icon, mimeType: "image/png", byteLength: 8 }],
              }),
            );
            break;
          case "launch":
            launches.push(JSON.parse(parameters));
            this.onservicecallback('{"returnValue":true}');
            break;
          case "getAppLoadStatus":
            this.onservicecallback('{"returnValue":true,"exist":true}');
            break;
        }
      }
      cancel() {
        stopped.push(this.method);
      }
    },
  });
  function publish(apps: object[]) {
    sendApps(JSON.stringify({ returnValue: true, subscribed: true, apps }));
  }

  Object.assign(globalThis, { document: browser.document, window: browser });
  const { Launcher } = await import("./main");
  const root = document.createElement("div");
  const view = createRoot(root);
  document.body.append(root);
  try {
    await act(async () =>
      view.render(
        <>
          <Launcher.UI.Apps />
          <Launcher.UI.Favorites />
        </>,
      ),
    );
    await act(async () => root.querySelector<HTMLButtonElement>("#add-apps")?.click());
    await act(async () => Bun.sleep(10));
    expect(
      root.querySelector('[aria-label="Open Moonlight TV"]'),
      root.textContent ?? "",
    ).not.toBeNull();
    expect(root.querySelector('[aria-label="Open Moonlight TV"] img')?.getAttribute("src")).toBe(
      icon,
    );
    expect(root.querySelector('[aria-label="Pin Moonlight TV"]')).not.toBeNull();
    expect(root.textContent).toContain("Installation classification unknown");
    expect(root.textContent).not.toContain("Plex");
    expect(root.querySelectorAll('[aria-label^="Open "]')).toHaveLength(2);
    expect(browser.localStorage.length).toBe(0);

    await act(async () =>
      publish([moonlight, { ...unknown, id: "player", title: "Player", systemApp: false }]),
    );
    await act(async () => Bun.sleep(10));
    expect(root.querySelector('[aria-label="Pin Unclassified"]')).toBeNull();
    expect(root.querySelector('[aria-label="Pin Player"]')).not.toBeNull();
    await act(async () => sendApps('{"returnValue":true,"subscribed":true,"apps":"invalid"}'));
    await act(async () => Bun.sleep(10));
    expect(root.querySelector('[aria-label="Pin Player"]')).not.toBeNull();
    expect(root.textContent).toContain("Showing the last available list");
    const moonlightButton = root.querySelector<HTMLButtonElement>(
      '[aria-label="Open Moonlight TV"]',
    );
    expect(moonlightButton?.disabled).toBe(false);
    await act(async () => moonlightButton?.click());
    await act(async () => Bun.sleep(10));
    expect(launches).toEqual([{ id: appId }]);

    await act(async () => browser.document.dispatchEvent(new browser.Event("webOSRelaunch")));
    await act(async () => Bun.sleep(10));
    expect(root.querySelector('[aria-label="Pin Player"]')).toBeNull();
    expect(root.querySelector('[aria-label="Pin Unclassified"]')).not.toBeNull();
    expect(iconReads).toBe(1);

    const oldSubscription = sendApps;
    for (const hidden of [true, false]) {
      Object.defineProperty(browser.document, "hidden", { configurable: true, value: hidden });
      await act(async () => browser.document.dispatchEvent(new browser.Event("visibilitychange")));
    }
    await act(async () => {
      oldSubscription('{"returnValue":true,"subscribed":true,"apps":[]}');
      await Bun.sleep(10);
    });
    expect(root.querySelector('[aria-label="Pin Moonlight TV"]')).not.toBeNull();
    await act(async () =>
      root.querySelector<HTMLButtonElement>('[aria-label="Pin Moonlight TV"]')?.click(),
    );
    expect(browser.localStorage.getItem("homescreen.launcher.favorites")).toBe(
      '{"version":1,"favorites":[{"name":"Moonlight TV","appId":"com.limelight.webos"}]}',
    );
  } finally {
    await act(async () => view.unmount());
    await browser.happyDOM.close();
  }
  expect(stopped.filter((method) => method === "listApps")).toHaveLength(3);
  expect(stopped.filter((method) => method === "listLaunchPoints")).toHaveLength(3);
});

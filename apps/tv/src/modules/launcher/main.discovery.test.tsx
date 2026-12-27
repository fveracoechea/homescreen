import "../../testing/dom";
import { expect, test } from "bun:test";
import { Window } from "happy-dom";
import { act } from "react";
import { createRoot } from "react-dom/client";

interface AppIdentity {
  id: string;
}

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
  const store = { id: "com.webos.app.discovery", title: "Apps", systemApp: true, visible: true };
  const homebrew = { id: "org.webosbrew.hbchannel", title: "Homebrew Channel", visible: true };
  const hdmi = { id: "com.webos.app.hdmi1", title: "HDMI 1", visible: true };
  const bookmark = { id: "browser", title: "Bookmark", visible: true };
  const helper = { id: "helper", title: "Invisible helper", visible: false };
  const self = { ...moonlight, id: "com.homescreen.launcher", title: "Homescreen" };
  const original = [moonlight, unknown, store, homebrew, hdmi, bookmark, helper, self];
  let sendApps = (_message: string) => {};
  let sendPoints = (_message: string) => {};
  let iconReads = 0;
  let holdInventory = false;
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
            if (!holdInventory) publish(original);
            break;
          case "listLaunchPoints":
            sendPoints = this.onservicecallback;
            if (!holdInventory) publishPoints(original);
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

  function publishPoints(apps: AppIdentity[]) {
    const launchPoints = apps
      .filter(({ id }) => id !== bookmark.id)
      .map(({ id }) => ({ id, launchPointId: `${id}_default` }));
    sendPoints(
      JSON.stringify({
        returnValue: true,
        subscribed: true,
        launchPoints: [
          ...launchPoints,
          { id: bookmark.id, launchPointId: "browser_bookmark", lptype: "bookmark" },
          { id: store.id, launchPointId: "duplicate_store", lptype: "default" },
        ],
      }),
    );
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
    expect(
      [...root.querySelectorAll('[aria-label="Available apps"] h3')].map((row) => row.textContent),
    ).toEqual(["Apps", "Homebrew Channel", "Moonlight TV", "Unclassified"]);
    expect(
      root.querySelector('[aria-label="Pin Apps"]')?.closest("li")?.querySelector("img"),
    ).toBeNull();
    expect(root.textContent).toContain("Installation classification unknown");
    expect(root.textContent).not.toContain("Plex");
    expect(browser.localStorage.length).toBe(0);

    const unwanted = (
      [
        ["com.webos.app.amazon-echo", "Amazon Echo"],
        ["com.webos.app.google-home", "Google Home"],
        ["com.webos.app.googleassistant", "Google Assistant"],
        ["com.webos.app.music", "Music"],
        ["com.webos.app.photovideo", "Photo & Video"],
        ["com.webos.app.cheeringtv", "Cheering TV"],
        ["com.webos.app.tips", "Tips"],
        ["com.webos.app.livetv", "Antenna"],
      ] as const
    ).map(([id, title]) => ({ id, title, visible: true, systemApp: true }));
    const similarName = { id: "owner.tv", title: "Live TV", visible: true, systemApp: false };
    const recovery = {
      id: "org.webosbrew.homechooser",
      title: "Home Chooser",
      visible: true,
      systemApp: true,
    };
    await act(async () => {
      const apps = [moonlight, ...unwanted, similarName, recovery];
      publish(apps);
      publishPoints(apps);
    });
    await act(async () => Bun.sleep(10));
    expect(
      [...root.querySelectorAll('[aria-label="Hidden apps"] h3')].map((row) => row.textContent),
    ).toEqual([
      "Amazon Echo",
      "Antenna",
      "Cheering TV",
      "Google Assistant",
      "Google Home",
      "Music",
      "Photo & Video",
      "Tips",
    ]);
    expect(
      [...root.querySelectorAll('[aria-label^="Open "]')].map((tile) =>
        tile.getAttribute("aria-label"),
      ),
    ).toEqual(["Open Moonlight TV", "Open Live TV", "Open Home Chooser"]);
    expect(root.querySelector('[aria-label="Hide Home Chooser"]')).toBeNull();

    await act(async () => {
      const apps = [moonlight, { ...unknown, id: "player", title: "Player", systemApp: false }];
      publish(apps);
      publishPoints(apps);
    });
    await act(async () => Bun.sleep(10));
    expect(root.querySelector('[aria-label="Pin Unclassified"]')).toBeNull();
    expect(root.querySelector('[aria-label="Pin Player"]')).not.toBeNull();
    await act(async () => sendApps('{"returnValue":true,"subscribed":true,"apps":"invalid"}'));
    await act(async () => Bun.sleep(10));
    expect(root.querySelector<HTMLButtonElement>('[aria-label="Pin Player"]')?.disabled).toBe(true);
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
    const search = root.querySelector<HTMLInputElement>("#app-search");
    if (!search) throw new Error("Missing app picker search");
    search.focus();
    holdInventory = true;
    for (const hidden of [true, false]) {
      Object.defineProperty(browser.document, "hidden", { configurable: true, value: hidden });
      await act(async () => browser.document.dispatchEvent(new browser.Event("visibilitychange")));
    }
    await act(async () => {
      oldSubscription('{"returnValue":true,"subscribed":true,"apps":[]}');
      await Bun.sleep(10);
    });
    expect(document.activeElement).toBe(search);
    expect(root.querySelector("#app-search")).toBe(search);
    expect(root.querySelector<HTMLButtonElement>('[aria-label="Pin Moonlight TV"]')?.disabled).toBe(
      true,
    );
    await act(async () => {
      publish(original);
      publishPoints(original);
      await Bun.sleep(10);
    });
    expect(root.querySelector('[aria-label="Pin Moonlight TV"]')).not.toBeNull();
    await act(async () =>
      root.querySelector<HTMLButtonElement>('[aria-label="Pin Moonlight TV"]')?.click(),
    );
    expect(browser.localStorage.getItem("homescreen.launcher.favorites")).toBe(
      '{"version":1,"favorites":[{"name":"Moonlight TV","appId":"com.limelight.webos"}]}',
    );

    await act(async () => {
      const apps = [moonlight, ...unwanted, similarName, recovery];
      publish(apps);
      publishPoints(apps);
    });
    await act(async () => Bun.sleep(10));
    expect(root.querySelector('[aria-label="Pin Antenna"]')).toBeNull();
    expect(root.querySelector('[aria-label="Pin Live TV"]')).not.toBeNull();
    expect(root.querySelector('[aria-label="Pin Home Chooser"]')).not.toBeNull();
    expect(root.querySelector('[aria-label="Hide Home Chooser"]')).toBeNull();
    await act(async () =>
      root.querySelector<HTMLButtonElement>('[aria-label="Show Antenna"]')?.click(),
    );
    expect(root.querySelector('[aria-label="Pin Antenna"]')).not.toBeNull();
    expect(root.textContent).toContain("Antenna is available to pin.");
    expect(root.querySelector('[aria-label="Open Antenna"]')).toBeNull();
    expect(document.activeElement?.getAttribute("aria-label")).toBe("Hide Antenna");
  } finally {
    await act(async () => view.unmount());
    await browser.happyDOM.close();
  }
  expect(stopped.filter((method) => method === "listApps")).toHaveLength(3);
  expect(stopped.filter((method) => method === "listLaunchPoints")).toHaveLength(3);
});

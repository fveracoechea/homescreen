import "../../testing/dom";
import { expect, test } from "bun:test";
import { Schema } from "effect";
import { Window } from "happy-dom";
import { act } from "react";
import { createRoot } from "react-dom/client";

const decodeCheck = Schema.decodeUnknownSync(Schema.Struct({ appId: Schema.String }));

test("a custom Favorite keeps its label and position through discovery, refresh failure, and reinstall", async () => {
  const browser = new Window({ url: "file:///apps/index.html" });
  const moonlight = {
    id: "com.limelight.webos",
    title: "Moonlight TV",
    visible: true,
    systemApp: false,
  };
  const player = { id: "owner.player", title: "Movie Player", visible: true, systemApp: false };
  const background = { id: "owner.background", title: "Background app", visible: false };
  const storageKey = "homescreen.launcher.favorites";
  const custom = { appId: moonlight.id, name: "Game streaming" };
  const saved = JSON.stringify({
    version: 2,
    favorites: [
      { appId: player.id, name: "Local movies" },
      custom,
      { appId: background.id, name: "Background app" },
    ],
    customApps: [custom],
  });
  browser.localStorage.setItem(storageKey, saved);
  let sendApps = (_message: string) => {};
  let apps = [player, moonlight, background];
  function publish() {
    sendApps(JSON.stringify({ returnValue: true, subscribed: true, apps }));
  }

  Object.assign(browser, {
    PalmSystem: {},
    WebOSServiceBridge: class {
      onservicecallback = (_message: string) => {};
      call(uri: string, parameters: string) {
        if (uri.endsWith("/getInfo")) {
          this.onservicecallback(
            '{"returnValue":true,"apiVersion":3,"root":true,"permitted":true}',
          );
        } else if (uri.endsWith("/listApps")) {
          sendApps = this.onservicecallback;
          publish();
        } else if (uri.endsWith("/listLaunchPoints")) {
          this.onservicecallback('{"returnValue":true,"subscribed":true,"launchPoints":[]}');
        } else if (uri.endsWith("/getAppLoadStatus")) {
          const { appId } = decodeCheck(JSON.parse(parameters));
          this.onservicecallback(
            JSON.stringify({ returnValue: true, exist: apps.some((app) => app.id === appId) }),
          );
        }
      }
      cancel() {}
    },
  });
  Object.assign(globalThis, { document: browser.document, window: browser });
  const { Launcher } = await import("./main");
  const root = document.createElement("div");
  const view = createRoot(root);
  document.body.append(root);
  const tiles = () =>
    [...root.querySelectorAll('[aria-label="Your Apps"] [aria-label^="Open "]')].map((button) =>
      button.getAttribute("aria-label"),
    );
  const favorite = () =>
    root.querySelector<HTMLButtonElement>('[aria-label="Open Game streaming"]');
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
    expect(tiles()).toEqual(["Open Local movies", "Open Game streaming", "Open Background app"]);
    expect(
      root.querySelector<HTMLButtonElement>('[aria-label="Open Background app"]')?.disabled,
    ).toBe(false);
    expect(root.querySelector('[aria-label="Pin Moonlight TV"]')).toBeNull();

    await act(async () => sendApps('{"returnValue":false,"errorCode":"timeout"}'));
    await act(async () => Bun.sleep(10));
    expect(root.querySelector('[aria-label="Your Apps"]')?.textContent).toContain(
      "Showing the last available list",
    );
    expect(favorite()?.disabled).toBe(false);

    apps = [player, background];
    await act(async () => browser.document.dispatchEvent(new browser.Event("webOSRelaunch")));
    await act(async () => Bun.sleep(10));
    expect(favorite()?.disabled).toBe(true);
    expect(root.querySelector('[aria-label="Your Apps"]')?.textContent).toContain("Not installed");
    expect(root.querySelector('[aria-label="Unpin Game streaming"]')).not.toBeNull();
    expect(browser.localStorage.getItem(storageKey)).toBe(saved);

    apps = [player, moonlight, background];
    await act(async () => publish());
    await act(async () => Bun.sleep(10));
    expect(tiles()).toEqual(["Open Local movies", "Open Game streaming", "Open Background app"]);
    expect(favorite()?.disabled).toBe(false);
    expect(browser.localStorage.getItem(storageKey)).toBe(saved);
  } finally {
    await act(async () => view.unmount());
    await browser.happyDOM.close();
  }
});

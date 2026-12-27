import "../../testing/dom";
import { expect, test } from "bun:test";
import { Window } from "happy-dom";
import { act } from "react";
import { createRoot } from "react-dom/client";

test("startup keeps one native host for local checks and launches without a media server", async () => {
  const browser = new Window({ url: "file:///apps/index.html" });
  const requests: {
    uri: string;
    parameters: string;
    respond: (message: string) => void;
  }[] = [];
  let discoveryAttempts = 0;
  let cancelled = 0;
  Object.assign(browser, {
    PalmSystem: {},
    PalmServiceBridge: class {
      onservicecallback = (_message: string) => {};
      appManager = false;
      call(uri: string, parameters: string) {
        if (uri.endsWith("/getInfo")) {
          discoveryAttempts += 1;
          this.onservicecallback('{"returnValue":false,"errorCode":"ServiceUnknown"}');
          return;
        }
        this.appManager = true;
        requests.push({ uri, parameters, respond: this.onservicecallback });
        if (uri.endsWith("/launch")) this.onservicecallback('{"returnValue":true}');
      }
      cancel() {
        if (this.appManager) cancelled += 1;
      }
    },
  });
  Object.assign(globalThis, { document: browser.document, window: browser });
  const { Launcher } = await import("./main");
  Reflect.deleteProperty(browser, "PalmServiceBridge");
  browser.localStorage.setItem(
    "homescreen.launcher.favorites",
    '{"version":1,"favorites":[{"name":"Netflix","appId":"netflix"}]}',
  );
  const root = document.createElement("div");
  const view = createRoot(root);
  document.body.append(root);
  try {
    await act(async () => view.render(<Launcher.UI.Apps />));
    expect(requests).toHaveLength(1);
    expect(requests[0]).toMatchObject({
      uri: "luna://com.webos.applicationManager/getAppLoadStatus",
      parameters: '{"appId":"netflix"}',
    });

    await visibility(true);
    expect(cancelled).toBe(1);
    await act(async () => requests[0]?.respond('{"returnValue":true,"exist":false}'));
    expect(root.textContent).not.toContain("Not installed");

    await visibility(false);
    expect(requests).toHaveLength(2);
    await act(async () => {
      requests[1]?.respond('{"returnValue":false,"errorCode":-103}');
      await Bun.sleep(10);
    });
    expect(root.textContent).toContain("TV security restrictions prevented this request.");

    const button = root.querySelector<HTMLButtonElement>('[aria-label="Open Netflix"]');
    expect(button?.disabled).toBe(false);
    await act(async () => {
      button?.click();
      await Bun.sleep(10);
    });
    expect(requests[2]).toMatchObject({
      uri: "luna://com.webos.applicationManager/launch",
      parameters: '{"id":"netflix"}',
    });
    expect(button?.closest("li")?.querySelector("output")).toBeNull();
    expect(cancelled).toBe(3);
    expect(discoveryAttempts).toBe(2);
  } finally {
    await act(async () => view.unmount());
    root.remove();
    await browser.happyDOM.close();
  }

  async function visibility(hidden: boolean) {
    Object.defineProperty(browser.document, "hidden", { configurable: true, value: hidden });
    await act(async () => {
      browser.document.dispatchEvent(new browser.Event("visibilitychange"));
    });
  }
});

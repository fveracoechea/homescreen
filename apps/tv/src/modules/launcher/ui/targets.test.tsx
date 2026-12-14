import "../../../testing/dom";
import { expect, test } from "bun:test";
import { Window } from "happy-dom";
import { act } from "react";
import { createRoot } from "react-dom/client";

test("alternate launch targets show safe installation feedback from the native bridge", async () => {
  const browser = new Window({ url: "file:///apps/index.html" });
  Object.assign(browser, {
    PalmSystem: {},
    PalmServiceBridge: class {
      onservicecallback = (_message: string) => {};
      call(_uri: string, parameters: string) {
        this.onservicecallback(
          parameters.includes("com.hbo.hbomax")
            ? '{"returnValue":false,"errorCode":-103,"errorText":"private bridge detail"}'
            : '{"returnValue":true,"exist":true}',
        );
      }
      cancel() {}
    },
  });
  Object.assign(globalThis, { document: browser.document, window: browser });
  browser.localStorage.setItem(
    "homescreen.launcher.favorites",
    '{"version":1,"favorites":[{"name":"HBO Max","appId":"com.wbd.stream"}]}',
  );
  const { Launcher } = await import("../main");
  const root = document.createElement("div");
  const view = createRoot(root);
  document.body.append(root);
  try {
    await act(async () => view.render(<Launcher.UI.Favorites />));
    const options = root.querySelector<HTMLButtonElement>(
      '[aria-label="Launch options for HBO Max"]',
    );
    expect(options?.disabled).toBe(false);
    await act(async () => options?.click());
    await act(async () => {
      await Bun.sleep(10);
    });
    const panel = root.querySelector("fieldset");
    expect(panel?.textContent).toContain("Installation unknown");
    expect(panel?.querySelector('[role="alert"]')?.textContent).toBe(
      "TV security restrictions prevented this request.",
    );
    expect(panel?.textContent).not.toContain("private bridge detail");
  } finally {
    await act(async () => view.unmount());
    await browser.happyDOM.close();
  }
});

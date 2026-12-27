import "../../testing/dom";
import { expect, test } from "bun:test";
import { Window } from "happy-dom";
import { createRoot } from "react-dom/client";
import { act } from "react";
import { onlineManager } from "@tanstack/react-query";
import { TvHostError } from "../tv-host/main";
import { Launcher, type TvAdapter } from "./main";

async function mount(adapter: TvAdapter) {
  const browser = new Window({ url: "file:///apps/index.html" });
  Object.assign(globalThis, { document: browser.document, window: browser });
  browser.localStorage.setItem(
    "homescreen.launcher.favorites",
    JSON.stringify({
      version: 1,
      favorites: [
        { name: "YouTube", appId: "youtube.leanback.v4" },
        { name: "Netflix", appId: "netflix" },
      ],
    }),
  );
  const root = document.createElement("div");
  const rootView = createRoot(root);
  document.body.append(root);
  await act(async () => rootView.render(<Launcher.UI.Apps adapter={adapter} />));
  return {
    browser,
    root,
    rootView,
    async close() {
      await act(async () => rootView.unmount());
      root.remove();
      await browser.happyDOM.close();
    },
  };
}

async function settle() {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 10));
  });
}

test("an offline app launch keeps focus and ignores a second activation before pending renders", async () => {
  const completion = Promise.withResolvers<void>();
  let launches = 0;
  const app = await mount({
    scope: "offline",
    kind: "native",
    check: async () => "installed",
    launch() {
      launches += 1;
      return completion.promise;
    },
  });
  const online = onlineManager.isOnline();
  try {
    onlineManager.setOnline(false);
    const button = app.root.querySelector<HTMLButtonElement>('[aria-label="Open YouTube"]');
    await act(async () => {
      button?.focus();
      button?.click();
      button?.click();
    });
    await settle();
    expect(launches).toBe(1);
    expect(button?.getAttribute("aria-busy")).toBe("true");
    expect(button?.closest("li")?.querySelector("output")).toBeNull();
    completion.resolve();
    await settle();
    expect(button?.getAttribute("aria-busy")).toBe("false");
    expect(button?.closest("li")?.querySelector("output")).toBeNull();
    expect(document.activeElement === button).toBe(true);
  } finally {
    onlineManager.setOnline(online);
    await app.close();
  }
});

test("missing apps are hidden while an unknown app can launch and recover without losing focus", async () => {
  let attempts = 0;
  const app = await mount({
    scope: "statuses",
    kind: "native",
    async check({ appId }) {
      if (appId === "netflix") return "missing";
      throw new Error("Permission denied");
    },
    async launch() {
      attempts += 1;
      if (attempts === 1) throw new TvHostError({ reason: "AppLocked" });
    },
  });
  try {
    await settle();
    const missing = app.root.querySelector<HTMLButtonElement>('[aria-label="Open Netflix"]');
    const youtube = app.root.querySelector<HTMLButtonElement>('[aria-label="Open YouTube"]');
    expect(missing).toBeNull();
    expect(app.root.querySelector("[data-nav-rail-end]")).toBeNull();
    expect(app.root.textContent).toContain("Permission denied");
    expect(youtube?.disabled).toBe(false);
    await act(async () => {
      youtube?.focus();
      youtube?.click();
    });
    await settle();
    expect(app.root.textContent).toContain(
      "The app is locked. Unlock it in TV settings, then try again.",
    );
    expect(document.activeElement).toBe(youtube);
    await act(async () => youtube?.click());
    await settle();
    expect(app.root.textContent).not.toContain("The app is locked.");
    expect(app.root.querySelectorAll('[aria-label^="Open "]').length).toBe(1);
    expect(attempts).toBe(2);
  } finally {
    await app.close();
  }
});

test("startup and foreground refresh are bounded to visibility transitions and manual retry", async () => {
  const reads: { appId: string; signal: AbortSignal }[] = [];
  let complete: (value: "installed" | "missing") => void = () => {};
  let fail: (error: Error) => void = () => {};
  const app = await mount({
    scope: "visibility",
    kind: "native",
    check(input) {
      reads.push(input);
      if (input.appId === "netflix") return Promise.resolve("installed");
      return new Promise((resolve, reject) => {
        complete = resolve;
        fail = reject;
      });
    },
    async launch() {},
  });
  try {
    expect(app.root.textContent).not.toContain("Checking installation");
    expect(reads.length).toBe(2);
    Object.defineProperty(app.browser.document, "hidden", { configurable: true, value: true });
    await act(async () => {
      app.browser.document.dispatchEvent(new app.browser.Event("visibilitychange"));
    });
    expect(reads[0]?.signal.aborted).toBe(true);
    complete("missing");
    await settle();
    expect(app.root.textContent).not.toContain("Not installed");
    expect(app.root.textContent).not.toContain("Retry");
    Object.defineProperty(app.browser.document, "hidden", { configurable: true, value: false });
    await act(async () => {
      app.browser.document.dispatchEvent(new app.browser.Event("visibilitychange"));
    });
    await settle();
    expect(reads.length).toBe(4);
    await act(async () => {
      app.browser.document.dispatchEvent(new app.browser.Event("visibilitychange"));
    });
    await settle();
    expect(reads.length).toBe(4);
    fail(new Error("Check failed"));
    await settle();
    const retry = [...app.root.querySelectorAll<HTMLButtonElement>("button")].find(
      (button) => button.textContent === "Retry YouTube check",
    );
    await act(async () => retry?.click());
    await settle();
    expect(reads.length).toBe(5);
    complete("installed");
    await settle();
    expect(app.root.textContent).not.toContain("Retry");
    expect(app.root.textContent).not.toContain("Installed");
    Object.defineProperty(app.browser.document, "hidden", { configurable: true, value: true });
    await act(async () => {
      app.browser.document.dispatchEvent(new app.browser.Event("visibilitychange"));
    });
    Object.defineProperty(app.browser.document, "hidden", { configurable: true, value: false });
    await act(async () => {
      app.browser.document.dispatchEvent(new app.browser.Event("visibilitychange"));
    });
    expect(reads.length).toBe(7);
    await app.close();
    expect(reads[5]?.signal.aborted).toBe(true);
  } finally {
    if (app.root.isConnected) await app.close();
  }
});

test("changed targets and same-named runtimes cannot inherit late checks or launch feedback", async () => {
  const reads: { appId: string; signal: AbortSignal }[] = [];
  let late: (value: "installed" | "missing") => void = () => {};
  let launchSignal: AbortSignal | undefined;
  const adapter: TvAdapter = {
    scope: "same-scope",
    kind: "native",
    check(input) {
      reads.push(input);
      if (input.appId !== "youtube.leanback.v4") return Promise.resolve("installed");
      return new Promise((resolve) => {
        late = resolve;
      });
    },
    launch(input) {
      const { signal } = input;
      launchSignal = signal;
      return new Promise(() => {});
    },
  };
  const app = await mount(adapter);
  try {
    const youtube = app.root.querySelector<HTMLButtonElement>('[aria-label="Open YouTube"]');
    await act(async () => youtube?.click());
    await settle();
    expect(youtube?.getAttribute("aria-busy")).toBe("true");
    const key = "homescreen.launcher.favorites";
    app.browser.localStorage.setItem(
      key,
      '{"version":1,"favorites":[{"name":"Replacement","appId":"replacement"}]}',
    );
    await act(async () => {
      app.browser.dispatchEvent(
        new app.browser.StorageEvent("storage", {
          key,
          storageArea: app.browser.localStorage,
        }),
      );
    });
    await settle();
    expect(reads[0]?.signal.aborted).toBe(true);
    expect(launchSignal?.aborted).toBe(true);
    late("missing");
    await settle();
    expect(app.root.textContent).not.toContain("YouTube");
    expect(app.root.textContent).not.toContain("Not installed");
    expect(
      app.root.querySelector<HTMLButtonElement>('[aria-label="Open Replacement"]')?.disabled,
    ).toBe(false);
    await act(async () =>
      app.rootView.render(
        <Launcher.UI.Apps
          adapter={{
            ...adapter,
            async check() {
              throw new Error("Different runtime denied");
            },
          }}
        />,
      ),
    );
    await settle();
    expect(app.root.textContent).toContain("Different runtime denied");
  } finally {
    await app.close();
  }
});

import "../../testing/dom";
import { expect, test } from "bun:test";
import { Window } from "happy-dom";
import { createRoot } from "react-dom/client";
import { act } from "react";
import { Launcher } from "./main";

test("fresh launcher shows the owner's ordered favorites without writing preferences", async () => {
  const browser = new Window({ url: "https://desktop.invalid" });
  Object.assign(globalThis, { document: browser.document, window: browser });
  const root = document.createElement("div");
  const rootView = createRoot(root);
  document.body.append(root);
  try {
    await act(async () =>
      rootView.render(
        <>
          <Launcher.UI.Apps />
          <Launcher.UI.Favorites />
        </>,
      ),
    );
    expect(
      [...root.querySelectorAll('[aria-label="Your Apps"] [aria-label^="Preview "]')].map(
        (button) => button.getAttribute("aria-label"),
      ),
    ).toEqual([
      "Preview YouTube",
      "Preview Netflix",
      "Preview Prime Video",
      "Preview Spotify",
      "Preview HBO Max",
      "Preview Aurora",
      "Preview ViX",
      "Preview Peacock",
      "Preview Twitch",
    ]);
    expect(
      [...root.querySelectorAll('[aria-label="Pinned apps"] h3')].map(
        (heading) => heading.textContent,
      ),
    ).toEqual([
      "YouTube",
      "Netflix",
      "Prime Video",
      "Spotify",
      "HBO Max",
      "Aurora",
      "ViX",
      "Peacock",
      "Twitch",
    ]);
    expect(browser.localStorage.length).toBe(0);
  } finally {
    await act(async () => rootView.unmount());
    await browser.happyDOM.close();
  }
});

test("the finished picker preserves configured text and pins a preview without launching", async () => {
  const browser = new Window({ url: "https://desktop.invalid" });
  Object.assign(globalThis, { document: browser.document, window: browser });
  browser.localStorage.setItem(
    "homescreen.launcher.favorites",
    JSON.stringify({ version: 1, favorites: [{ name: "<b>My app</b>", appId: "configured.app" }] }),
  );
  const root = document.createElement("div");
  const rootView = createRoot(root);
  document.body.append(root);
  let launches = 0;
  browser.addEventListener("homescreen:launch", () => {
    launches += 1;
  });
  try {
    await act(async () => rootView.render(<Launcher.UI.Favorites />));
    await act(async () => root.querySelector<HTMLButtonElement>("#add-apps")?.click());
    expect(root.querySelector('label[for="app-search"]')?.textContent).toBe(
      "Search available apps",
    );
    expect(root.querySelector('[aria-label="Pinned apps"] li h3')?.textContent).toBe(
      "<b>My app</b>",
    );
    expect(root.querySelector("li b")).toBeNull();
    await act(async () =>
      root.querySelector<HTMLButtonElement>('[aria-label="Pin Netflix"]')?.click(),
    );
    expect(
      [...root.querySelectorAll('[aria-label="Pinned apps"] li h3')].map(
        (item) => item.textContent,
      ),
    ).toEqual(["<b>My app</b>", "Netflix"]);
    expect(root.textContent).not.toContain("Checking installation");
    expect(launches).toBe(0);
  } finally {
    await act(async () => rootView.unmount());
    await browser.happyDOM.close();
  }
});

test("runtime mode never substitutes simulation in an unsupported production browser", async () => {
  const browser = new Window({ url: "file:///preview/index.html" });
  Object.assign(globalThis, { document: browser.document, window: browser });
  const root = document.createElement("div");
  const rootView = createRoot(root);
  document.body.append(root);
  try {
    await act(async () => rootView.render(<Launcher.UI.Apps mode="runtime" />));
    expect(root.textContent).toContain("App launching is unavailable on this device");
    const button = root.querySelector<HTMLButtonElement>('[aria-label="Open YouTube"]');
    expect(button).not.toBeNull();
    expect(button?.disabled).toBe(true);
    expect(root.textContent).not.toContain("simulated");
    expect(root.textContent).not.toContain("preview only");
  } finally {
    await act(async () => rootView.unmount());
    await browser.happyDOM.close();
  }
});

test("explicit demo makes no native calls even when native capability exists", async () => {
  const browser = new Window({ url: "file:///preview/index.html" });
  let requests = 0;
  Object.assign(browser, {
    PalmSystem: {},
    PalmServiceBridge: function () {
      return {
        onservicecallback: (_message: string) => {},
        call() {
          requests += 1;
          this.onservicecallback('{"returnValue":false,"errorCode":-103}');
        },
        cancel() {},
      };
    },
  });
  Object.assign(globalThis, { document: browser.document, window: browser });
  const root = document.createElement("div");
  const rootView = createRoot(root);
  document.body.append(root);
  try {
    await act(async () => rootView.render(<Launcher.UI.Apps mode="demo" />));
    const button = root.querySelector<HTMLButtonElement>('[aria-label="Preview YouTube"]');
    await act(async () => {
      button?.focus();
      button?.click();
    });
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 10));
    });
    expect(root.textContent).toContain("YouTube preview only");
    expect(document.activeElement).toBe(button);
    expect(requests).toBe(0);
    expect(browser.localStorage.length).toBe(0);
    await act(async () => rootView.render(<Launcher.UI.Apps />));
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 10));
    });
    expect(requests).toBe(11);
    expect(root.textContent).toContain("TV security restrictions prevented this request");
    expect(root.textContent).toContain("TV security restrictions");
    expect(root.textContent).not.toContain("does not support");
    expect(root.textContent).not.toContain("simulated");
    expect(root.textContent).not.toContain("preview only");
  } finally {
    await act(async () => rootView.unmount());
    await browser.happyDOM.close();
  }
});

test("default edits update Home and a new window retains the exact order after reload", async () => {
  const browser = new Window({ url: "https://desktop.invalid" });
  Object.assign(globalThis, { document: browser.document, window: browser });
  const root = document.createElement("div");
  const rootView = createRoot(root);
  document.body.append(root);
  const key = "homescreen.launcher.favorites";
  try {
    await act(async () =>
      rootView.render(
        <>
          <Launcher.UI.Apps />
          <Launcher.UI.Favorites />
        </>,
      ),
    );
    await act(async () =>
      root.querySelector<HTMLButtonElement>('[aria-label="Move Netflix earlier"]')?.click(),
    );
    await act(async () =>
      root.querySelector<HTMLButtonElement>('[aria-label="Unpin YouTube"]')?.click(),
    );
    expect(document.activeElement?.getAttribute("aria-label")).toBe("Unpin Prime Video");
    expect(
      [...root.querySelectorAll('[aria-label="Your Apps"] [aria-label^="Preview "]')].map(
        (button) => button.getAttribute("aria-label"),
      ),
    ).toEqual([
      "Preview Netflix",
      "Preview Prime Video",
      "Preview Spotify",
      "Preview HBO Max",
      "Preview Aurora",
      "Preview ViX",
      "Preview Peacock",
      "Preview Twitch",
    ]);
    const saved = browser.localStorage.getItem(key);
    const reloaded = new Window({ url: "https://desktop.invalid" });
    try {
      reloaded.localStorage.setItem(key, saved ?? "");
      await act(async () => rootView.unmount());
      Object.assign(globalThis, { document: reloaded.document, window: reloaded });
      const next = document.createElement("div");
      const nextView = createRoot(next);
      document.body.append(next);
      await act(async () => nextView.render(<Launcher.UI.Apps />));
      expect(
        [...next.querySelectorAll('[aria-label="Your Apps"] [aria-label^="Preview "]')].map(
          (button) => button.getAttribute("aria-label"),
        ),
      ).toEqual([
        "Preview Netflix",
        "Preview Prime Video",
        "Preview Spotify",
        "Preview HBO Max",
        "Preview Aurora",
        "Preview ViX",
        "Preview Peacock",
        "Preview Twitch",
      ]);
      await act(async () => nextView.unmount());
    } finally {
      await reloaded.happyDOM.close();
    }
  } finally {
    await act(async () => rootView.unmount());
    await browser.happyDOM.close();
  }
});

test("a failed save stays visible on Home even after a simulated launch", async () => {
  const browser = new Window({ url: "https://desktop.invalid" });
  Object.assign(globalThis, { document: browser.document, window: browser });
  const root = document.createElement("div");
  const rootView = createRoot(root);
  document.body.append(root);
  try {
    await act(async () =>
      rootView.render(
        <>
          <Launcher.UI.Apps />
          <Launcher.UI.Favorites />
        </>,
      ),
    );
    Object.defineProperty(browser, "localStorage", {
      get() {
        throw new Error("quota");
      },
    });
    await act(async () =>
      root.querySelector<HTMLButtonElement>('[aria-label="Unpin YouTube"]')?.click(),
    );
    await act(async () =>
      root.querySelector<HTMLButtonElement>('[aria-label="Preview Netflix"]')?.click(),
    );
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 10));
    });
    const home = root.querySelector('[aria-labelledby="apps-heading"]');
    expect(home?.textContent).toContain("Changes are not saved");
    expect(home?.textContent).toContain("Netflix preview only");
  } finally {
    await act(async () => rootView.unmount());
    await browser.happyDOM.close();
  }
});

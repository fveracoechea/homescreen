import "../../testing/dom";
import { EffectTest } from "../../testing/effect-test";
import { expect, test } from "bun:test";
import { Window } from "happy-dom";
import { createRoot } from "react-dom/client";
import { act } from "react";
import { Launcher, type TvAdapter } from "./main";
import { Effect } from "effect";
import { TvHost } from "../tv-host/main";

async function settle() {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 10));
  });
}

async function openLaunchOptions(root: HTMLElement, name: string) {
  await act(async () =>
    root.querySelector<HTMLButtonElement>(`[aria-label="Launch options for ${name}"]`)?.click(),
  );
}

test("saved favorites check their legacy targets independently without hiding failed or missing apps", async () => {
  const browser = new Window({ url: "file:///apps/index.html" });
  Object.assign(globalThis, { document: browser.document, window: browser });
  browser.localStorage.setItem(
    "homescreen.launcher.favorites",
    JSON.stringify({
      version: 1,
      favorites: [
        { name: "YouTube", appId: "youtube.leanback.v4" },
        { name: "Netflix", appId: "netflix" },
        { name: "Prime Video", appId: "amazon" },
        { name: "Spotify", appId: "spotify-beehive" },
        { name: "HBO Max", appId: "com.wbd.stream" },
        { name: "Aurora", appId: "com.aurora.gamestream" },
        { name: "ViX", appId: "vix" },
        { name: "Peacock", appId: "com.peacock.tv" },
        { name: "Twitch", appId: "twitch.adamffdev.v1" },
        { name: "Homebrew Channel", appId: "org.webosbrew.hbchannel" },
        { name: "LG Content Store", appId: "com.webos.app.discovery" },
      ],
    }),
  );
  const root = document.createElement("div");
  const rootView = createRoot(root);
  document.body.append(root);
  const checked: string[] = [];
  const launched: string[] = [];
  const adapter: TvAdapter = {
    scope: "catalog",
    kind: "native",
    async check(input) {
      const { appId } = input;
      checked.push(appId);
      if (appId === "netflix") throw new Error("Netflix check denied");
      return appId === "com.wbd.stream" ? "missing" : "installed";
    },
    async launch(input) {
      const { appId } = input;
      launched.push(appId);
    },
  };
  try {
    await act(async () => rootView.render(<Launcher.UI.Apps adapter={adapter} />));
    await settle();
    expect([...checked].sort()).toEqual(
      [
        "youtube.leanback.v4",
        "netflix",
        "amazon",
        "spotify-beehive",
        "com.wbd.stream",
        "com.hbo.hbomax",
        "com.aurora.gamestream",
        "vix",
        "com.peacock.tv",
        "twitch.adamffdev.v1",
        "com.tbsniller.smarttwitchwebostv",
        "org.webosbrew.hbchannel",
        "com.webos.app.discovery",
      ].sort(),
    );
    const logos = [...root.querySelectorAll('[aria-label^="Open "] img')];
    expect(logos).toHaveLength(9);
    expect(new Set(logos.map((logo) => logo.getAttribute("src"))).size).toBe(9);
    const max = root.querySelector<HTMLButtonElement>('[aria-label="Open HBO Max"]');
    const netflix = root.querySelector<HTMLButtonElement>('[aria-label="Open Netflix"]');
    expect(max?.disabled).toBe(true);
    expect(netflix?.disabled).toBe(false);
    expect(root.textContent).toContain("Netflix check denied");
    expect(root.textContent).not.toContain("Retry YouTube check");
    expect(root.textContent).not.toContain("Retry HBO Max check");
    await act(async () => netflix?.click());
    await settle();
    expect(launched).toEqual(["netflix"]);
  } finally {
    await act(async () => rootView.unmount());
    await browser.happyDOM.close();
  }
});

test("settings choose installed variants behind one favorite and retain its name, position and explicit target on reload", async () => {
  const browser = new Window({ url: "file:///apps/index.html" });
  Object.assign(globalThis, { document: browser.document, window: browser });
  const key = "homescreen.launcher.favorites";
  browser.localStorage.setItem(
    key,
    JSON.stringify({
      version: 1,
      favorites: [
        { name: "My videos", appId: "youtube.leanback.v4" },
        { name: "Evening HBO", appId: "com.wbd.stream" },
        { name: "My streams", appId: "twitch.adamffdev.v1" },
      ],
    }),
  );
  const root = document.createElement("div");
  const rootView = createRoot(root);
  document.body.append(root);
  const launched: string[] = [];
  const adapter: TvAdapter = {
    scope: "variants",
    kind: "native",
    async check() {
      return "installed";
    },
    async launch(input) {
      const { appId } = input;
      launched.push(appId);
    },
  };

  function composition() {
    return (
      <>
        <Launcher.UI.Apps adapter={adapter} />
        <Launcher.UI.Favorites adapter={adapter} />
      </>
    );
  }

  try {
    await act(async () => rootView.render(composition()));
    expect(root.querySelector('[aria-label^="Use "]') === null).toBe(true);
    await openLaunchOptions(root, "Evening HBO");
    await openLaunchOptions(root, "My streams");
    await settle();
    const target = root.querySelector<HTMLButtonElement>(
      '[aria-label="Use com.hbo.hbomax for Evening HBO"]',
    );
    expect(target).not.toBeNull();
    await act(async () => {
      target?.focus();
      target?.click();
    });
    await settle();
    expect(document.activeElement).toBe(target);
    expect(target?.getAttribute("aria-pressed")).toBe("true");
    await act(async () =>
      root
        .querySelector<HTMLButtonElement>(
          '[aria-label="Use com.tbsniller.smarttwitchwebostv for My streams"]',
        )
        ?.click(),
    );
    await settle();
    expect(root.querySelector('[aria-label="Pin HBO Max"]')).toBeNull();
    expect(root.querySelector('[aria-label="Pin Twitch"]')).toBeNull();
    expect(
      [...root.querySelectorAll('[aria-label^="Open "]')].map((tile) =>
        tile.getAttribute("aria-label"),
      ),
    ).toEqual(["Open My videos", "Open Evening HBO", "Open My streams"]);
    const saved = browser.localStorage.getItem(key);
    expect(saved).toBe(
      JSON.stringify({
        version: 1,
        favorites: [
          { name: "My videos", appId: "youtube.leanback.v4" },
          { name: "Evening HBO", appId: "com.hbo.hbomax" },
          { name: "My streams", appId: "com.tbsniller.smarttwitchwebostv" },
        ],
      }),
    );
    await act(async () => rootView.unmount());
    const reloaded = new Window({ url: "file:///apps/index.html" });
    try {
      reloaded.localStorage.setItem(key, saved ?? "");
      Object.assign(globalThis, { document: reloaded.document, window: reloaded });
      const reloadRoot = document.createElement("div");
      const reloadRootView = createRoot(reloadRoot);
      document.body.append(reloadRoot);
      await act(async () => reloadRootView.render(composition()));
      await openLaunchOptions(reloadRoot, "Evening HBO");
      await settle();
      expect(
        reloadRoot
          .querySelector('[aria-label="Use com.hbo.hbomax for Evening HBO"]')
          ?.getAttribute("aria-pressed"),
      ).toBe("true");
      await act(async () =>
        reloadRoot.querySelector<HTMLButtonElement>('[aria-label="Open Evening HBO"]')?.click(),
      );
      await settle();
      expect(launched).toEqual(["com.hbo.hbomax"]);
      await act(async () => reloadRootView.unmount());
    } finally {
      await reloaded.happyDOM.close();
    }
  } finally {
    await act(async () => rootView.unmount());
    await browser.happyDOM.close();
  }
});

test("late results and disappearing selected variants never substitute another target or leak launch feedback", async () => {
  const browser = new Window({ url: "file:///apps/index.html" });
  Object.assign(globalThis, { document: browser.document, window: browser });
  const key = "homescreen.launcher.favorites";
  browser.localStorage.setItem(
    key,
    '{"version":1,"favorites":[{"name":"HBO Max","appId":"com.wbd.stream"}]}',
  );
  const root = document.createElement("div");
  const rootView = createRoot(root);
  document.body.append(root);
  let lateCheck: (status: "installed" | "missing") => void = () => {};
  let lateLaunch: () => void = () => {};
  let launchSignal: AbortSignal | undefined;
  let selectedMissing = false;
  const adapter: TvAdapter = {
    scope: "late-variants",
    kind: "native",
    check(input) {
      const { appId } = input;
      if (appId === "com.wbd.stream")
        return new Promise((resolve) => {
          lateCheck = resolve;
        });
      return Promise.resolve(selectedMissing ? "missing" : "installed");
    },
    launch(input) {
      const { signal } = input;
      launchSignal = signal;
      return new Promise((resolve) => {
        lateLaunch = resolve;
      });
    },
  };
  try {
    await act(async () =>
      rootView.render(
        <>
          <Launcher.UI.Apps adapter={adapter} />
          <Launcher.UI.Favorites adapter={adapter} />
        </>,
      ),
    );
    await settle();
    await act(async () =>
      root.querySelector<HTMLButtonElement>('[aria-label="Open HBO Max"]')?.click(),
    );
    await settle();
    expect(root.textContent).toContain("Opening HBO Max");
    await openLaunchOptions(root, "HBO Max");
    await act(async () =>
      root
        .querySelector<HTMLButtonElement>('[aria-label="Use com.hbo.hbomax for HBO Max"]')
        ?.click(),
    );
    await settle();
    expect(launchSignal?.aborted).toBe(true);
    await act(async () => {
      lateCheck("missing");
      lateLaunch();
    });
    await settle();
    expect(root.textContent).not.toContain("launch requested");
    expect(root.querySelector('[aria-label="Your Apps"] li p') === null).toBe(true);
    expect(root.querySelector<HTMLButtonElement>('[aria-label="Open HBO Max"]')?.disabled).toBe(
      false,
    );
    selectedMissing = true;
    await act(async () =>
      [...root.querySelectorAll<HTMLButtonElement>("button")]
        .find((button) => button.textContent === "Retry HBO Max targets")
        ?.click(),
    );
    await settle();
    expect(
      root
        .querySelector('[aria-label="Use com.hbo.hbomax for HBO Max"]')
        ?.getAttribute("aria-pressed"),
    ).toBe("true");
    expect(browser.localStorage.getItem(key)).toContain('"appId":"com.hbo.hbomax"');
    for (const hidden of [true, false]) {
      Object.defineProperty(browser.document, "hidden", { configurable: true, value: hidden });
      await act(async () => {
        browser.document.dispatchEvent(new browser.Event("visibilitychange"));
      });
    }
    await settle();
    expect(root.querySelector<HTMLButtonElement>('[aria-label="Open HBO Max"]')?.disabled).toBe(
      true,
    );
    expect(root.querySelector('[aria-label="Your Apps"] li p')?.textContent).toBe("Not installed");
    await act(async () => lateCheck("installed"));
    await settle();
    expect(
      root
        .querySelector('[aria-label="Use com.hbo.hbomax for HBO Max"]')
        ?.getAttribute("aria-pressed"),
    ).toBe("true");
    expect(root.querySelector('[aria-label="Your Apps"] li p')?.textContent).toBe("Not installed");
  } finally {
    await act(async () => rootView.unmount());
    await browser.happyDOM.close();
  }
});

test("mixed browser preview demonstrates absent, unknown, alternate and failed launch outcomes without native requests", async () => {
  const browser = new Window({ url: "file:///apps/index.html?launcherScenario=mixed" });
  let nativeRequests = 0;
  const host = Object.assign(browser, {
    PalmSystem: {},
    PalmServiceBridge: class {
      onservicecallback = (_message: string) => {};
      call() {
        nativeRequests += 1;
      }
      cancel() {}
    },
  });
  const selection = TvHost.select({ host, mode: "demo", allowDemo: true });
  const layer = TvHost.layerFor(selection);
  const adapter: TvAdapter = {
    ...selection,
    check: (input) =>
      EffectTest.run({
        layer,
        signal: input.signal,
        effect: Effect.gen(function* () {
          const tv = yield* TvHost;
          return yield* tv.check(input.appId);
        }),
      }),
    launch: (input) =>
      EffectTest.run({
        layer,
        signal: input.signal,
        effect: Effect.gen(function* () {
          const tv = yield* TvHost;
          yield* tv.launch({ appId: input.appId });
        }),
      }),
  };
  Object.assign(globalThis, { document: browser.document, window: browser });
  const root = document.createElement("div");
  const rootView = createRoot(root);
  document.body.append(root);
  try {
    await act(async () =>
      rootView.render(
        <>
          <Launcher.UI.Apps adapter={adapter} />
          <Launcher.UI.Favorites adapter={adapter} />
        </>,
      ),
    );
    await settle();
    expect(root.querySelector<HTMLButtonElement>('[aria-label="Preview Netflix"]')?.disabled).toBe(
      true,
    );
    expect(root.querySelector<HTMLButtonElement>('[aria-label="Preview Spotify"]')?.disabled).toBe(
      false,
    );
    expect(root.textContent).toContain("Simulated check failure");
    const preview = root.querySelector<HTMLButtonElement>('[aria-label="Preview YouTube"]');
    await act(async () => {
      preview?.focus();
      preview?.click();
    });
    await settle();
    expect(root.textContent).toContain("YouTube preview only");
    expect(document.activeElement).toBe(preview);
    expect(browser.localStorage.length).toBe(0);
    await openLaunchOptions(root, "HBO Max");
    await settle();
    expect(root.textContent).toContain("Simulated installation");
    await act(async () =>
      root
        .querySelector<HTMLButtonElement>('[aria-label="Use com.hbo.hbomax for HBO Max"]')
        ?.click(),
    );
    await settle();
    expect(root.querySelector('[aria-label="Pin HBO Max"]')).toBeNull();
    await act(async () =>
      root.querySelector<HTMLButtonElement>('[aria-label="Preview Peacock"]')?.click(),
    );
    await settle();
    expect(root.textContent).toContain("Simulated launch failure");
    expect(nativeRequests).toBe(0);
  } finally {
    await act(async () => rootView.unmount());
    await browser.happyDOM.close();
  }
});

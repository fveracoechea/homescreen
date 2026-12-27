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

test("Settings preserves previously selected launch IDs without offering an ID editor", async () => {
  const browser = new Window({ url: "file:///apps/index.html" });
  Object.assign(globalThis, { document: browser.document, window: browser });
  const key = "homescreen.launcher.favorites";
  browser.localStorage.setItem(
    key,
    JSON.stringify({
      version: 1,
      favorites: [
        { name: "My videos", appId: "youtube.leanback.v4" },
        { name: "Evening HBO", appId: "com.hbo.hbomax" },
        { name: "My streams", appId: "com.tbsniller.smarttwitchwebostv" },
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

  try {
    const saved = browser.localStorage.getItem(key);
    await act(async () =>
      rootView.render(
        <>
          <Launcher.UI.Apps adapter={adapter} />
          <Launcher.UI.Favorites adapter={adapter} />
        </>,
      ),
    );
    expect(root.querySelector('[aria-label^="Launch options"]')).toBeNull();
    expect(root.querySelector("#add-custom-app")).toBeNull();
    expect(
      [...root.querySelectorAll('[aria-label="Pinned apps"] h3')].map((row) => row.textContent),
    ).toEqual(["My videos", "Evening HBO", "My streams"]);
    await act(async () =>
      root.querySelector<HTMLButtonElement>('[aria-label="Open Evening HBO"]')?.click(),
    );
    await settle();
    expect(launched).toEqual(["com.hbo.hbomax"]);
    expect(browser.localStorage.getItem(key)).toBe(saved);
  } finally {
    await act(async () => rootView.unmount());
    await browser.happyDOM.close();
  }
});

test("mixed browser preview demonstrates absent, unknown and failed launch outcomes without native requests", async () => {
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

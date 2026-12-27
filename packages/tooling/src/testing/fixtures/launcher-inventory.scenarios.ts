import { expect } from "bun:test";

const key = "homescreen.launcher.favorites";
const legacy = { name: "My player", appId: "owner.player" };
const missing = { name: "Old player", appId: "owner.old" };
const initialPreferences = JSON.stringify({
  version: 2,
  favorites: [missing, legacy],
  customApps: [legacy, missing],
});
const available =
  "[...document.querySelectorAll('[aria-label=\"Available apps\"] h3')].map(row => row.textContent)";
const pinned =
  "[...document.querySelectorAll('[aria-label=\"Pinned apps\"] h3')].map(row => row.textContent)";
const home =
  "[...document.querySelectorAll('[aria-label=\"Your Apps\"] button[aria-label^=\"Open \"]')].map(button => button.getAttribute('aria-label'))";

const bridge = `
  const entry = (id, title, systemApp = false) => ({ id, title, systemApp, visible: true });
  const lgStore = entry("com.webos.app.discovery", "Apps", true);
  const bookmark = entry("owner.bookmark", "Bookmark");
  const catalog = [
    entry(${JSON.stringify(legacy.appId)}, "Media Player"),
    lgStore,
    entry("org.webosbrew.hbchannel", "Homebrew Channel"),
    { ...entry("owner.music1", "Music Player"), largeIcon: "large.png" },
    entry("owner.music2", "Music Player"),
    entry("com.webos.app.hdmi1", "HDMI 1"),
    { ...entry("owner.helper", "Invisible helper"), visible: false },
    entry("com.homescreen.launcher", "Homescreen"),
  ];
  window.PalmSystem = {};
  window.inventory = { reads: 0, icons: [], launches: [], permitted: true, apps: [...catalog, bookmark] };
  window.WebOSServiceBridge = class {
    call(uri, parameters) {
      const method = uri.split('/').at(-1);
      const send = fields => this.onservicecallback(JSON.stringify({ returnValue: true, ...fields }));
      switch (method) {
        case "getInfo":
          send({ apiVersion: 3, root: true, permitted: inventory.permitted, isSelectedHome: false });
          break;
        case "listApps":
          inventory.reads++;
          send({ subscribed: true, apps: inventory.apps });
          break;
        case "listLaunchPoints":
          inventory.deny = () => this.onservicecallback('{"returnValue":false,"errorCode":"forbidden"}');
          inventory.complete = () => send({
            subscribed: true,
            launchPoints: [
              ...inventory.apps.filter(app => app.id !== bookmark.id)
                .map(({ id, title }) => ({ id, title, launchPointId: id + "_default" })),
              { id: bookmark.id, lptype: "bookmark", launchPointId: "bookmark" },
              { id: lgStore.id, lptype: "default", launchPointId: "duplicate" },
            ],
          });
          if (!inventory.hold) inventory.complete();
          break;
        case "launch":
          inventory.launches.push(JSON.parse(parameters));
          send({});
          break;
        case "getAppLoadStatus":
          send({ exist: inventory.apps.some(app => app.id === JSON.parse(parameters).appId) });
          break;
        case "getIcons": {
          const { items } = JSON.parse(parameters);
          inventory.icons.push(...items);
          send({ icons: items.map(() => ({ errorCode: "noIcon" })) });
          break;
        }
        default:
          this.onservicecallback('{"returnValue":false}');
      }
    }
    cancel() {}
  };
`;

async function waitFor(view: Bun.WebView, expression: string) {
  await view.evaluate(
    `new Promise((resolve, reject) => {const end = Date.now() + 2500;
      function check() {
        if (${expression}) resolve(true);
        else if (Date.now() > end) reject(new Error(${JSON.stringify(expression)}));
        else requestAnimationFrame(check);
      } check()})`,
  );
}

async function click(view: Bun.WebView, selector: string) {
  const element = `document.querySelector(${JSON.stringify(selector)})`;
  await waitFor(view, element);
  await view.evaluate(`${element}.focus({ preventScroll: true })`);
  await view.evaluate(
    "new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))",
  );
  await view.scrollTo(selector);
  await view.click(selector, { timeout: 2500 });
}

const credits = '[data-nav-id="settings-credits"]';
const pinnedApps = '[data-nav-id="settings-pinned-apps"]';
const backHome = 'a[data-nav-id="settings-back-home"]';
const settings = '[data-nav-id="settings"]';
const notice = "document.querySelector('#app-picker output')?.textContent";

export async function assertInstalledApps(view: Bun.WebView) {
  await view.cdp("Page.addScriptToEvaluateOnNewDocument", { source: bridge });
  await view.cdp("Network.emulateNetworkConditions", {
    offline: true,
    latency: 0,
    downloadThroughput: -1,
    uploadThroughput: -1,
  });
  await view.evaluate(
    `localStorage.setItem(${JSON.stringify(key)}, ${JSON.stringify(initialPreferences)})`,
  );
  await view.reload();
  await waitFor(view, "window.inventory?.reads === 1");
  expect(await view.evaluate("inventory.icons")).toEqual([]);
  await click(view, pinnedApps);
  await click(view, "#add-apps");
  await waitFor(view, `${available}.length === 4`);
  await waitFor(view, "inventory.icons.length === 1");
  expect(await view.evaluate("inventory.icons")).toEqual([
    { id: "owner.music1", size: "largeIcon" },
  ]);
  expect(await view.evaluate(available)).toEqual([
    "Apps",
    "Homebrew Channel",
    "Music Player",
    "Music Player",
  ]);
  expect(await view.evaluate(pinned)).toEqual(["Old player", "My player"]);
  expect(
    await view.evaluate(
      `document.querySelector('[aria-label="Pin Apps"]').closest('li').querySelector('span[aria-hidden] > span')?.textContent`,
    ),
  ).toBe("A");
  await click(view, "#app-search");
  await view.type("not found");
  await waitFor(
    view,
    "document.querySelector('#app-picker').textContent.includes('No apps match')",
  );
  await click(view, credits);
  await click(view, pinnedApps);
  expect(await view.evaluate("inventory.reads")).toBe(1);
  await click(view, "#add-apps");
  await click(view, '[aria-label="Pin Apps"]');
  await waitFor(view, `${pinned}.includes('Apps')`);
  await click(view, '[aria-label="Pin Homebrew Channel"]');
  await waitFor(view, `${pinned}.includes('Homebrew Channel')`);
  await click(view, '[aria-label="Move Homebrew Channel earlier"]');
  expect(await view.evaluate(pinned)).toEqual([
    "Old player",
    "My player",
    "Homebrew Channel",
    "Apps",
  ]);
  expect(await view.evaluate("inventory.launches")).toEqual([]);

  await click(view, backHome);
  await waitFor(view, `${home}.length === 4`);
  expect(await view.evaluate(home)).toEqual([
    "Open Old player",
    "Open My player",
    "Open Homebrew Channel",
    "Open Apps",
  ]);
  await waitFor(view, `document.querySelector('[aria-label="Open Old player"]')?.disabled`);
  for (const [index, name] of ["Apps", "Homebrew Channel"].entries()) {
    const button = `document.querySelector('[aria-label="Open ${name}"]:enabled')`;
    await waitFor(view, button);
    await view.evaluate(`${button}.focus()`);
    await view.press("Enter");
    await waitFor(view, `inventory.launches.length === ${index + 1}`);
  }
  expect(await view.evaluate("inventory.launches")).toEqual([
    { id: "com.webos.app.discovery" },
    { id: "org.webosbrew.hbchannel" },
  ]);

  await view.evaluate(`(() => {
    inventory.apps.push({ id: "owner.new", title: "New app", visible: true });
    inventory.hold = true;
    inventory.readsBeforeSettings = inventory.reads;
  })()`);
  await click(view, settings);
  await click(view, "#add-apps");
  await waitFor(view, `${notice}?.includes('Reading TV apps')`);
  expect(await view.evaluate(available)).toEqual(["Music Player", "Music Player"]);
  expect(
    await view.evaluate(`document.querySelector('[aria-label="Pin Music Player"]').disabled`),
  ).toBe(true);
  expect(await view.evaluate(pinned)).toEqual([
    "Old player",
    "My player",
    "Homebrew Channel",
    "Apps",
  ]);
  await click(view, credits);
  await click(view, pinnedApps);
  expect(await view.evaluate("inventory.reads - inventory.readsBeforeSettings")).toBe(1);
  await click(view, "#add-apps");
  await view.evaluate("(inventory.hold = false, inventory.complete())");
  await waitFor(view, `${available}.includes('New app')`);
  await view.evaluate("inventory.deny()");
  await waitFor(view, `${notice}?.includes('Permission to read TV apps was denied')`);
  expect(await view.evaluate(available)).toContain("New app");
  expect(await view.evaluate(`document.querySelector('[aria-label="Pin New app"]').disabled`)).toBe(
    true,
  );
  await view.evaluate(`document.querySelector('[aria-label="Unpin Apps"]').focus()`);
  await view.press("Enter");
  await waitFor(view, `${pinned}.length === 3`);
  const remembered = `JSON.parse(localStorage.getItem(${JSON.stringify(key)}))?.favorites.map(app => app.name)`;
  const expected = ["Old player", "My player", "Homebrew Channel"];
  expect(await view.evaluate(remembered)).toEqual(expected);
  await view.reload();
  await waitFor(
    view,
    `JSON.stringify(${remembered}) === ${JSON.stringify(JSON.stringify(expected))}`,
  );
  await waitFor(view, `${pinned}.length === 3`);
  expect(await view.evaluate(pinned)).toEqual(expected);
  await click(view, backHome);
  await waitFor(view, `${home}.length === 3`);
  expect(await view.evaluate(home)).toEqual([
    "Open Old player",
    "Open My player",
    "Open Homebrew Channel",
  ]);
}

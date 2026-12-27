import { expect } from "bun:test";
import { Schema } from "effect";

const decodeRequest = Schema.decodeUnknownSync(
  Schema.Struct({ data: Schema.Struct({ request: Schema.Struct({ url: Schema.String }) }) }),
);
const decodeScript = Schema.decodeUnknownSync(Schema.Struct({ identifier: Schema.String }));

const key = "homescreen.launcher.favorites";
const names =
  "[...document.querySelectorAll('[aria-label=\"Pinned apps\"] li h3')].map(item=>item.textContent)";
const available =
  "[...document.querySelectorAll('[aria-label=\"Available apps\"] li h3')].map(item=>item.textContent)";
const backHome = '[data-nav-id="settings-back-home"]';

export async function waitFor(view: Bun.WebView, expression: string) {
  await view.evaluate(
    `new Promise((resolve,reject)=>{const end=Date.now()+2500;function check(){if(${expression})resolve(true);else if(Date.now()>end)reject(new Error('Favorites condition timed out: '+${JSON.stringify(expression)}));else requestAnimationFrame(check)}check()})`,
  );
}

async function click(view: Bun.WebView, selector: string) {
  const element = `document.querySelector(${JSON.stringify(selector)})`;
  await waitFor(view, element);
  await view.evaluate(`${element}.focus({preventScroll:true})`);
  await view.evaluate(
    "new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))",
  );
  await view.scrollTo(selector);
  await view.click(selector, { timeout: 2500 });
}

export async function focus(view: Bun.WebView, label: string) {
  await waitFor(
    view,
    `document.activeElement?.getAttribute('aria-label')===${JSON.stringify(label)}`,
  );
  expect(await view.evaluate("document.activeElement.disabled")).toBe(false);
}

async function pin(view: Bun.WebView, name: string) {
  await click(view, `[aria-label="Pin ${name}"]`);
  await waitFor(view, `${names}.includes(${JSON.stringify(name)})`);
}

export async function assertIsolatedFavorites(view: Bun.WebView) {
  await waitFor(view, "document.querySelector('#favorites-heading')?.textContent==='Pinned apps'");
  expect(await view.evaluate(`localStorage.getItem(${JSON.stringify(key)})`)).toBeNull();
  expect(await view.evaluate(names)).toEqual([
    "YouTube",
    "Netflix",
    "Prime Video",
    "Spotify",
    "HBO Max",
    "Aurora",
    "ViX",
    "Peacock",
    "Twitch",
    "Homebrew Channel",
    "LG Content Store",
  ]);
  expect(await view.evaluate(available)).toEqual([]);
  expect(await view.evaluate("document.querySelector('#app-search')===null")).toBe(true);
}

export async function assertFavorites(view: Bun.WebView, artifacts: string) {
  await view.cdp("Emulation.setEmulatedMedia", {
    features: [{ name: "prefers-reduced-motion", value: "reduce" }],
  });
  await assertIsolatedFavorites(view);
  await Bun.write(`${artifacts}/fresh-favorites.png`, await view.screenshot());
  await view.evaluate(
    `localStorage.setItem(${JSON.stringify(key)},'{"version":1,"favorites":[]}')`,
  );
  await view.reload();
  await waitFor(view, "document.querySelector('#add-apps')!==null");
  const requests: string[] = [];
  function request(event: Event) {
    const parsed = decodeRequest(event);
    if (/^https?:/.test(parsed.data.request.url)) requests.push(parsed.data.request.url);
  }

  view.addEventListener("Network.requestWillBeSent", request);
  try {
    await view.resize(1920, 1080);
    await view.cdp("Network.emulateNetworkConditions", {
      offline: true,
      latency: 0,
      downloadThroughput: -1,
      uploadThroughput: -1,
    });
    await view.evaluate(
      "document.addEventListener('homescreen:launch',()=>{throw new Error('Unexpected launch dispatch')})",
    );
    await waitFor(view, "document.activeElement.dataset.navId==='settings-pinned-apps'");
    await view.press("ArrowRight");
    expect(await view.evaluate("document.activeElement.id")).toBe("add-apps");
    await view.press("Enter");
    await view.press("ArrowDown");
    expect(await view.evaluate("document.activeElement.id")).toBe("app-search");
    await view.press("Escape");
    await waitFor(view, "document.querySelector('#app-picker').hidden");
    expect(await view.evaluate("document.activeElement.id")).toBe("add-apps");
    await view.press("Enter");
    await view.press("ArrowDown");
    await view.evaluate(`document.activeElement.dispatchEvent(new KeyboardEvent('keydown', {
      keyCode: 461, bubbles: true, cancelable: true
    }))`);
    await waitFor(view, "document.querySelector('#app-picker').hidden");
    expect(await view.evaluate("document.activeElement.id")).toBe("add-apps");
    await view.press("Enter");
    await view.press("ArrowDown");
    await view.type("net");
    await view.press("ArrowLeft");
    expect(await view.evaluate("document.activeElement.selectionStart")).toBe(2);
    await waitFor(view, `JSON.stringify(${available}) === '["Netflix"]'`);
    expect(await view.evaluate(available)).toEqual(["Netflix"]);
    await view.press("ArrowDown");
    await focus(view, "Pin Netflix");
    await view.press("Enter");
    await focus(view, "Unpin Netflix");
    expect(await view.evaluate(names)).toEqual(["Netflix"]);
    expect(await view.evaluate(available)).toEqual([]);
    await click(view, '[aria-label="Clear search"]');
    expect(await view.evaluate("document.activeElement.id")).toBe("app-search");
    await pin(view, "Aurora");
    await focus(view, "Pin HBO Max");
    expect(await view.evaluate(names)).toEqual(["Netflix", "Aurora"]);
    await click(view, '[aria-label="Move Aurora earlier"]');
    await focus(view, "Move Aurora later");
    expect(await view.evaluate(names)).toEqual(["Aurora", "Netflix"]);
    await view.press("Enter");
    await focus(view, "Move Aurora earlier");
    expect(await view.evaluate(names)).toEqual(["Netflix", "Aurora"]);
    await view.press("ArrowUp");
    await focus(view, "Move Netflix later");
    await view.press("ArrowDown");
    await focus(view, "Move Aurora earlier");
    expect(await view.evaluate("getComputedStyle(document.activeElement).outlineWidth")).toBe(
      "3px",
    );
    await assertStackedLists(view);
    await Bun.write(`${artifacts}/picker-1920x1080.png`, await view.screenshot());
    await view.resize(2560, 1440);
    await view.scrollTo("#app-search");
    await assertStackedLists(view);
    await Bun.write(`${artifacts}/picker-2560x1440.png`, await view.screenshot());
    await view.reload();
    await waitFor(view, `${names}.length===2`);
    expect(await view.evaluate(names)).toEqual(["Netflix", "Aurora"]);
    await click(view, '[aria-label="Hide Aurora"]');
    await focus(view, "Show Aurora");
    await view.reload();
    await waitFor(view, `document.querySelector('[aria-label="Show Aurora"]')!==null`);
    expect(await view.evaluate(names)).toEqual(["Netflix", "Aurora"]);
    await click(view, backHome);
    await waitFor(view, "document.querySelector('[aria-label=\"Preview Netflix\"]')!==null");
    expect(
      await view.evaluate("document.querySelector('[aria-label=\"Preview Aurora\"]')===null"),
    ).toBe(true);
    await view.evaluate("history.back()");
    await waitFor(view, `document.querySelector('[aria-label="Unpin Aurora"]')!==null`);
    await view.evaluate("document.querySelector('[aria-label=\"Unpin Aurora\"]').focus()");
    await view.press("ArrowRight");
    await focus(view, "Show Aurora");
    await view.press("Enter");
    await focus(view, "Hide Aurora");
    await click(view, "#add-apps");
    await click(view, '[aria-label="Hide Twitch"]');
    await focus(view, "Show Twitch");
    expect(await view.evaluate(available)).not.toContain("Twitch");
    await view.reload();
    await waitFor(view, "document.querySelector('#add-apps')!==null");
    await click(view, "#add-apps");
    await click(view, '[aria-label="Show Twitch"]');
    await focus(view, "Hide Twitch");
    expect(await view.evaluate(available)).toContain("Twitch");
    await click(view, "[data-nav-id=settings-tv]");
    await waitFor(view, "document.querySelector('#default-home-heading')");
    await view.evaluate("history.back()");
    await waitFor(view, "document.querySelector('#add-apps')!==null");
    expect(await view.evaluate(names)).toEqual(["Netflix", "Aurora"]);
    await click(view, backHome);
    await waitFor(view, `document.querySelector('section[aria-label="Your Apps"]')!==null`);
    expect(
      await view.evaluate(
        "[...document.querySelectorAll('[aria-label=\"Your Apps\"] [aria-label^=\"Preview \"]')].map(button=>button.getAttribute('aria-label'))",
      ),
    ).toEqual(["Preview Netflix", "Preview Aurora"]);
    await waitFor(
      view,
      "[...document.querySelectorAll('[aria-label=\"Your Apps\"] img')].filter(img=>img.complete&&img.naturalWidth>0).length===2",
    );
    await click(view, '[aria-label="Preview Netflix"]');
    await waitFor(
      view,
      `document.querySelector('section[aria-label="Your Apps"] output')?.textContent.includes('Simulated launch')`,
    );
    expect(
      await view.evaluate(
        `document.querySelector('section[aria-label="Your Apps"] output').textContent`,
      ),
    ).toContain("Simulated launch; no app was launched");
    await view.evaluate("history.back()");
    await waitFor(view, "document.querySelector('#add-apps')!==null");
    await click(view, '[aria-label="Unpin Netflix"]');
    await focus(view, "Unpin Aurora");
    await click(view, '[aria-label="Unpin Aurora"]');
    expect(await view.evaluate("document.activeElement.id")).toBe("add-apps");
    expect(await view.evaluate(names)).toEqual([]);
    await click(view, backHome);
    await waitFor(view, `document.querySelector('section[aria-label="Your Apps"]')!==null`);
    expect(
      await view.evaluate("document.querySelectorAll('[aria-label=\"Your Apps\"] li').length"),
    ).toBe(0);
    await view.evaluate("history.back()");
    await waitFor(view, "document.querySelector('#add-apps')!==null");
    await click(view, "#add-apps");
    await view.resize(3840, 2160);
    await pin(view, "Peacock");
    expect(await view.evaluate("document.documentElement.scrollWidth<=innerWidth")).toBe(true);
    expect(
      await view.evaluate(
        "(()=>{const name=document.querySelector('[aria-label=\"Pinned apps\"] h3');return name.getBoundingClientRect().height <= parseFloat(getComputedStyle(name).lineHeight) + 1})()",
      ),
    ).toBe(true);
    await view.scrollTo('[aria-label="Unpin Peacock"]');
    await Bun.write(`${artifacts}/picker-3840x2160.png`, await view.screenshot());
    await view.evaluate(
      `localStorage.setItem(${JSON.stringify(key)},${JSON.stringify(JSON.stringify({ version: 1, favorites: [{ name: "Living room", appId: "netflix" }] }))})`,
    );
    await view.reload();
    await waitFor(view, `${names}.includes('Living room')`);
    await click(view, "#add-apps");
    await click(view, "#app-search");
    await view.type("net");
    await waitFor(view, `${available}.length===0`);
    expect(await view.evaluate(available)).toEqual([]);
    await click(view, '[aria-label="Unpin Living room"]');
    await focus(view, "Pin Netflix");
    expect(await view.evaluate(available)).toEqual(["Netflix"]);
    expect(await view.evaluate(names)).toEqual([]);
    await Bun.write(`${artifacts}/picker-renamed-pin-focus.png`, await view.screenshot());
    await recovery(view, artifacts);
    expect(requests).toEqual([]);
  } finally {
    view.removeEventListener("Network.requestWillBeSent", request);
  }
}

async function assertStackedLists(view: Bun.WebView) {
  expect(
    await view.evaluate(
      "(()=>{const a=document.querySelector('#app-picker').getBoundingClientRect();const p=document.querySelector('[aria-label=\"Pinned apps\"]').getBoundingClientRect();return a.bottom<p.top&&Math.abs(a.left-p.left)<2})()",
    ),
  ).toBe(true);
  expect(await view.evaluate("document.documentElement.scrollWidth<=innerWidth")).toBe(true);
}

async function recovery(view: Bun.WebView, artifacts: string) {
  for (const value of ["{", '{"version":99,"favorites":[]}']) {
    await view.evaluate(`localStorage.setItem(${JSON.stringify(key)},${JSON.stringify(value)})`);
    await view.reload();
    await waitFor(
      view,
      "document.querySelector('output')?.textContent.includes('could not be read')",
    );
    expect(await view.evaluate(names)).toEqual([]);
    expect(await view.evaluate(`localStorage.getItem(${JSON.stringify(key)})`)).toBe(value);
  }
  await Bun.write(`${artifacts}/favorites-recovery.png`, await view.screenshot());
  await view.evaluate(
    "(()=>{window.originalFavoriteSave=Storage.prototype.setItem;Storage.prototype.setItem=function(){throw new DOMException('Synthetic quota','QuotaExceededError')}})()",
  );
  await click(view, "#add-apps");
  await pin(view, "Netflix");
  expect(await view.evaluate(names)).toEqual(["Netflix"]);
  expect(await view.evaluate("document.querySelector('output').textContent")).toContain(
    "not saved",
  );
  await click(view, "[data-nav-id=settings-tv]");
  await waitFor(view, "document.querySelector('#default-home-heading')");
  await view.evaluate("history.back()");
  await waitFor(view, "document.querySelector('#add-apps')!==null");
  expect(await view.evaluate(names)).toEqual(["Netflix"]);
  expect(await view.evaluate("document.querySelector('output').textContent")).toContain(
    "not saved",
  );
  await Bun.write(`${artifacts}/favorites-unsaved.png`, await view.screenshot());
  await view.evaluate("Storage.prototype.setItem=window.originalFavoriteSave");
  await click(view, "#add-apps");
  await pin(view, "Peacock");
  expect(await view.evaluate("document.querySelector('output').textContent")).not.toContain(
    "not saved",
  );
  await view.reload();
  await waitFor(view, `${names}.length===2`);
  expect(await view.evaluate(names)).toEqual(["Netflix", "Peacock"]);
  const script = decodeScript(
    await view.cdp("Page.addScriptToEvaluateOnNewDocument", {
      source:
        "Object.defineProperty(window,'localStorage',{get(){throw new DOMException('Synthetic denial','SecurityError')}})",
    }),
  );
  try {
    await view.reload();
    await waitFor(
      view,
      "document.querySelector('output')?.textContent.includes('could not be read')",
    );
    await click(view, "#add-apps");
    await pin(view, "YouTube");
    expect(await view.evaluate(names)).toEqual(["YouTube"]);
    expect(await view.evaluate("document.querySelector('output').textContent")).toContain(
      "not saved",
    );
  } finally {
    await view.cdp("Page.removeScriptToEvaluateOnNewDocument", { identifier: script.identifier });
  }
}

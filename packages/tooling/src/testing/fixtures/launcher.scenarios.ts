import { expect } from "bun:test";
import { z } from "zod";

const key = "homescreen.launcher.favorites";
const names = "[...document.querySelectorAll('li h3')].map(item=>item.textContent)";

async function waitFor(view: Bun.WebView, expression: string) {
  await view.evaluate(
    `new Promise((resolve,reject)=>{const end=Date.now()+2500;function check(){if(${expression})resolve(true);else if(Date.now()>end)reject(new Error('Favorites condition timed out: '+${JSON.stringify(expression)}));else requestAnimationFrame(check)}check()})`,
  );
}

async function click(view: Bun.WebView, selector: string) {
  await view.scrollTo(selector);
  await view.click(selector);
}

async function add(view: Bun.WebView, name: string, appId: string) {
  await click(view, "#favorite-name");
  await view.press("Home");
  await view.press("End", { modifiers: ["Shift"] });
  await view.press("Backspace");
  await view.type(name);
  expect(await view.evaluate("document.querySelector('#favorite-name').value")).toBe(name);
  await view.press("Tab");
  expect(await view.evaluate("document.activeElement.id")).toBe("favorite-app-id");
  await view.press("Home");
  await view.press("End", { modifiers: ["Shift"] });
  await view.press("Backspace");
  await view.type(appId);
  expect(await view.evaluate("document.querySelector('#favorite-app-id').value")).toBe(appId);
  await view.press("Tab");
  expect(await view.evaluate("document.activeElement.textContent")).toBe("Add favorite");
  await view.press("Enter");
}

async function focus(view: Bun.WebView, label: string) {
  await waitFor(
    view,
    `document.activeElement?.getAttribute('aria-label')===${JSON.stringify(label)}`,
  );
  expect(await view.evaluate("document.activeElement.disabled")).toBe(false);
}

export async function assertIsolatedFavorites(view: Bun.WebView) {
  await waitFor(view, "document.querySelector('#favorites-heading')?.textContent==='Favorites'");
  expect(await view.evaluate(`localStorage.getItem(${JSON.stringify(key)})`)).toBeNull();
  expect(await view.evaluate(names)).toEqual([]);
  expect(await view.evaluate("document.body.textContent.includes('No favorites yet')")).toBe(true);
}

export async function assertFavorites(view: Bun.WebView, artifacts: string) {
  await assertIsolatedFavorites(view);
  const requests: string[] = [];
  function request(event: Event) {
    const parsed = z
      .object({ data: z.object({ request: z.object({ url: z.string() }) }) })
      .parse(event);
    if (/^https?:/.test(parsed.data.request.url)) requests.push(parsed.data.request.url);
  }
  view.addEventListener("Network.requestWillBeSent", request);
  try {
    await view.resize(1280, 1200);
    await view.cdp("Network.emulateNetworkConditions", {
      offline: true,
      latency: 0,
      downloadThroughput: -1,
      uploadThroughput: -1,
    });
    await view.evaluate(
      "document.addEventListener('homescreen:launch',()=>{throw new Error('Unexpected launch dispatch')})",
    );
    await add(view, " Alpha ", " configured.alpha ");
    await add(view, "Beta", "configured.beta");
    expect(await view.evaluate(names)).toEqual(["Alpha", "Beta"]);
    expect(await view.evaluate("document.querySelector('#favorite-name').value")).toBe("");
    await add(view, "Duplicate", "configured.alpha");
    expect(await view.evaluate("document.querySelector('[role=alert]').textContent")).toContain(
      "already",
    );
    expect(await view.evaluate(names)).toEqual(["Alpha", "Beta"]);
    await add(view, " ", "invalid");
    expect(await view.evaluate("document.querySelector('[role=alert]').textContent")).toContain(
      "Display name",
    );
    await click(view, '[aria-label="Move Beta earlier"]');
    await focus(view, "Move Beta later");
    expect(await view.evaluate(names)).toEqual(["Beta", "Alpha"]);
    await view.press("Tab", { modifiers: ["Shift"] });
    expect(await view.evaluate("document.activeElement.textContent")).toBe("Add favorite");
    await view.press("Tab");
    await view.press("Space");
    await focus(view, "Move Beta earlier");
    expect(await view.evaluate(names)).toEqual(["Alpha", "Beta"]);
    await view.press("Enter");
    await focus(view, "Move Beta later");
    expect(await view.evaluate("getComputedStyle(document.activeElement).outlineWidth")).toBe(
      "3px",
    );
    expect(await view.evaluate(names)).toEqual(["Beta", "Alpha"]);
    await Bun.write(`${artifacts}/favorites-reordered.png`, await view.screenshot());
    await view.reload();
    await waitFor(view, "document.querySelectorAll('li').length===2");
    expect(await view.evaluate(names)).toEqual(["Beta", "Alpha"]);
    await click(view, "nav a:nth-child(2)");
    await waitFor(view, "document.querySelector('h1').textContent==='App server settings'");
    await view.evaluate("history.back()");
    await waitFor(view, "document.querySelector('#favorite-name')!==null");
    expect(await view.evaluate(names)).toEqual(["Beta", "Alpha"]);
    expect(
      await view.evaluate(
        "document.querySelector('[aria-label=\"Launch Beta (unavailable)\"]').disabled",
      ),
    ).toBe(true);
    expect(
      await view.evaluate("document.body.textContent.includes('Installation is not checked')"),
    ).toBe(true);
    await click(view, '[aria-label="Remove Beta"]');
    await focus(view, "Remove Alpha");
    expect(await view.evaluate(names)).toEqual(["Alpha"]);
    await add(view, "Gamma", "configured.gamma");
    await click(view, '[aria-label="Remove Gamma"]');
    await focus(view, "Remove Alpha");
    await click(view, '[aria-label="Remove Alpha"]');
    expect(await view.evaluate("document.activeElement.id")).toBe("favorite-name");
    await recovery(view, artifacts);
    expect(requests).toEqual([]);
  } finally {
    view.removeEventListener("Network.requestWillBeSent", request);
  }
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
  await add(view, "Unsaved", "configured.unsaved");
  expect(await view.evaluate(names)).toEqual(["Unsaved"]);
  expect(await view.evaluate("document.querySelector('output').textContent")).toContain(
    "not saved",
  );
  await click(view, "nav a:nth-child(2)");
  await view.evaluate("history.back()");
  await waitFor(view, "document.querySelector('#favorite-name')!==null");
  expect(await view.evaluate(names)).toEqual(["Unsaved"]);
  expect(await view.evaluate("document.querySelector('output').textContent")).toContain(
    "not saved",
  );
  await Bun.write(`${artifacts}/favorites-unsaved.png`, await view.screenshot());
  await view.evaluate("Storage.prototype.setItem=window.originalFavoriteSave");
  await add(view, "Retry", "configured.retry");
  expect(await view.evaluate("document.querySelector('output')===null")).toBe(true);
  await view.reload();
  await waitFor(view, "document.querySelectorAll('li').length===2");
  expect(await view.evaluate(names)).toEqual(["Unsaved", "Retry"]);
  const script = z.object({ identifier: z.string() }).parse(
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
    await add(view, "Denied", "configured.denied");
    expect(await view.evaluate(names)).toEqual(["Denied"]);
    expect(await view.evaluate("document.querySelector('output').textContent")).toContain(
      "not saved",
    );
  } finally {
    await view.cdp("Page.removeScriptToEvaluateOnNewDocument", { identifier: script.identifier });
  }
}

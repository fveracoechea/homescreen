import { expect } from "bun:test";
import { z } from "zod";

export function desktopAssertions({
  view,
  url,
  directory,
  requests,
  waitFor,
}: {
  view: Bun.WebView;
  url: string;
  directory: string;
  requests: readonly string[];
  waitFor: (expression: string) => Promise<void>;
}) {
  async function heading(text: string) {
    await waitFor(`document.querySelector('h1')?.textContent===${JSON.stringify(text)}`);
  }
  async function clickNavigation(selector: string) {
    await view.evaluate(
      `document.querySelector(${JSON.stringify(selector)}).focus({preventScroll:true})`,
    );
    await view.scrollTo(selector);
    await view.click(selector, { timeout: 2500 });
  }
  async function product() {
    await view.cdp("Emulation.setEmulatedMedia", {
      features: [{ name: "prefers-reduced-motion", value: "reduce" }],
    });
    const initial = new URL(url).searchParams.get("route");
    await heading(
      initial === "/settings"
        ? "App server settings"
        : initial
          ? "Screen not found"
          : "Dune: Part Two",
    );
    expect(await view.evaluate("location.pathname")).toBe(new URL(url).pathname);
    if (!initial) {
      await Bun.write(`${directory}/overview.png`, await view.screenshot());
      await view.press("Tab");
      expect(await view.evaluate("document.activeElement?.textContent.trim()")).toBe("Home");
      await view.press("Tab");
      expect(await view.evaluate("document.activeElement?.textContent")).toBe(" Settings");
      expect(await view.evaluate("getComputedStyle(document.activeElement).outlineStyle")).toBe(
        "solid",
      );
      await view.press("Enter");
      await heading("App server settings");
    } else {
      await view.reload();
      await heading(initial === "/settings" ? "App server settings" : "Screen not found");
      await clickNavigation("nav a");
      await heading("Dune: Part Two");
      expect(await view.evaluate("document.querySelectorAll('input').length")).toBe(0);
      await clickNavigation("nav a:nth-child(2)");
      await heading("App server settings");
    }
    await Bun.write(`${directory}/settings.png`, await view.screenshot());
    expect(await view.evaluate("document.body.textContent.includes('Not configured')")).toBe(true);
    expect(await view.evaluate("document.querySelector('#app-search')!==null")).toBe(true);
    await view.reload();
    await heading("App server settings");
    await view.evaluate("history.back()");
    await heading("Dune: Part Two");
    await view.evaluate("history.forward()");
    await heading("App server settings");
    await clickNavigation("nav a");
    await heading("Dune: Part Two");
    await clickNavigation("nav a:nth-child(2)");
    await heading("App server settings");
    expect(await view.evaluate("location.pathname")).toBe(new URL(url).pathname);
    expect(requests).toEqual([]);
  }
  async function button() {
    await heading("Button examples");
    await view.press("Tab");
    expect(await view.evaluate("document.activeElement?.id")).toBe("enabled");
    expect(await view.evaluate("getComputedStyle(document.activeElement).outlineWidth")).toBe(
      "3px",
    );
    await view.press("Enter");
    await view.press("Space");
    await view.click("#enabled");
    expect(await view.evaluate("document.querySelector('#events').textContent")).toBe(
      "click:true:true;click:true:true;click:true:true;",
    );
    await view.click("#disabled");
    await view.click("#busy");
    expect(await view.evaluate("document.querySelector('#events').textContent")).toBe(
      "click:true:true;click:true:true;click:true:true;",
    );
    expect(await view.evaluate("document.querySelector('#busy').getAttribute('aria-busy')")).toBe(
      "true",
    );
    expect(
      await view.evaluate("getComputedStyle(document.querySelector('#disabled')).opacity"),
    ).toBe("0.5");
    expect(
      await view.evaluate("getComputedStyle(document.querySelector('#secondary')).backgroundColor"),
    ).toBe("rgb(32, 42, 57)");
    await view.evaluate("document.querySelector('#enabled').focus()");
    await view.press("Tab");
    expect(await view.evaluate("document.activeElement?.id")).toBe("secondary");
    await view.press("Tab");
    expect(await view.evaluate("document.activeElement?.id")).toBe("icon-enabled");
    expect(await view.evaluate("document.activeElement.matches(':focus-visible')")).toBe(true);
    expect(await view.evaluate("getComputedStyle(document.activeElement).outlineWidth")).toBe(
      "3px",
    );
    expect(await view.evaluate("getComputedStyle(document.activeElement).outlineColor")).toBe(
      "rgb(185, 221, 255)",
    );
    await view.press("Enter");
    await view.press("Space");
    await view.click("#icon-enabled svg");
    expect(await view.evaluate("document.querySelector('#icon-events').textContent")).toBe(
      "click:true:true;click:true:true;click:true:true;",
    );
    await view.click("#icon-disabled");
    await view.click("#icon-busy");
    expect(await view.evaluate("document.querySelector('#icon-events').textContent")).toBe(
      "click:true:true;click:true:true;click:true:true;",
    );
    expect(await view.evaluate("document.querySelector('#icon-busy').disabled")).toBe(true);
    expect(
      await view.evaluate("document.querySelector('#icon-busy').getAttribute('aria-busy')"),
    ).toBe("true");
    expect(
      await view.evaluate(
        "document.querySelector('#icon-enabled [aria-hidden=true] svg').getAttribute('focusable')",
      ),
    ).toBe("false");
    const tree = z
      .object({
        nodes: z.array(
          z.object({
            ignored: z.boolean(),
            role: z.object({ value: z.string() }),
            name: z.object({ value: z.string() }).optional(),
          }),
        ),
      })
      .parse(await view.cdp("Accessibility.getFullAXTree"));
    for (const label of ["Refresh status", "Disabled refresh", "Busy refresh"]) {
      expect(tree.nodes).toContainEqual({
        ignored: false,
        role: { value: "button" },
        name: { value: label },
      });
    }
    expect(
      tree.nodes.some((node) => !node.ignored && node.name?.value === "Decorative refresh"),
    ).toBe(false);
    await view.evaluate("document.querySelector('#icon-enabled').focus()");
    await view.press("Tab");
    expect(await view.evaluate("document.activeElement?.id")).not.toBe("icon-disabled");
    expect(await view.evaluate("document.activeElement?.id")).not.toBe("icon-busy");
    await Bun.write(`${directory}/icon-button.png`, await view.screenshot());
  }
  async function compatibility() {
    await heading("Router compatibility");
    await waitFor("document.querySelector('#query')?.textContent==='synthetic'");
    expect(await view.evaluate("document.querySelector('#stable').textContent")).toBe("true:0");
    expect(await view.evaluate("document.querySelector('#fetch-schema').textContent")).toBe(
      "function",
    );
    expect(await view.evaluate("document.querySelector('#callbacks').textContent")).toBe("");
    await view.click("aside button");
    await waitFor("document.querySelector('#stable').textContent==='true:1'");
    await view.click("a");
    await waitFor("document.querySelector('#callbacks').textContent.includes('start:/slow')");
    await view.click("main > button");
    await waitFor("document.querySelector('h2')?.textContent==='Resolved test route'");
    expect(await view.evaluate("document.querySelector('#callbacks').textContent")).toBe(
      "start:/slow;change:/slow;",
    );
    await view.click("#ready");
    await waitFor("document.querySelector('h2')?.textContent==='Ready test route'");
    const before = await view.evaluate("document.querySelector('#callbacks').textContent");
    await view.click("main > button:nth-of-type(2)");
    await waitFor("document.querySelector('#location').textContent==='/ready?search=only'");
    expect(await view.evaluate("document.querySelector('#callbacks').textContent")).toBe(before);
    expect(requests).toEqual([]);
  }
  async function storage(write: boolean) {
    expect(await view.evaluate("isSecureContext")).toBe(true);
    expect(await view.evaluate("document.title")).toBe("Disposable HTTPS fixture");
    expect(await view.evaluate("document.cookie")).toBe("");
    expect(await view.evaluate("localStorage.getItem('isolation')")).toBeNull();
    expect(await view.evaluate("indexedDB.databases().then(d=>d.map(x=>x.name))")).toEqual([]);
    if (write) {
      await view.evaluate(
        "(()=>{document.cookie='isolation=written; SameSite=Strict';localStorage.setItem('isolation','written')})()",
      );
      await view.evaluate(
        "new Promise((resolve,reject)=>{const r=indexedDB.open('isolation',1);r.onupgradeneeded=()=>r.result.createObjectStore('values');r.onerror=()=>reject(r.error);r.onsuccess=()=>{const db=r.result;const t=db.transaction('values','readwrite');t.objectStore('values').put('written','key');t.oncomplete=()=>{db.close();resolve(true)}}})",
      );
      expect(await view.evaluate("document.cookie")).toContain("isolation=written");
      expect(await view.evaluate("localStorage.getItem('isolation')")).toBe("written");
      expect(await view.evaluate("indexedDB.databases().then(d=>d.map(x=>x.name))")).toEqual([
        "isolation",
      ]);
    } else {
      expect(await view.evaluate("document.cookie")).toBe("");
      expect(await view.evaluate("localStorage.getItem('isolation')")).toBeNull();
      expect(await view.evaluate("indexedDB.databases().then(d=>d.map(x=>x.name))")).toEqual([]);
    }
  }
  return { product, button, compatibility, storage };
}

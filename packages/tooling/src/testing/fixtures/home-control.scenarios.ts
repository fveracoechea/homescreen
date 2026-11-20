import { expect } from "bun:test";
import { z } from "zod";

async function waitFor(view: Bun.WebView, expression: string) {
  await view.evaluate(
    `new Promise((resolve,reject)=>{const end=Date.now()+2500;function check(){if(${expression})resolve(true);else if(Date.now()>end)reject(new Error('Status condition timed out: '+${JSON.stringify(expression)}));else setTimeout(check,25)}check()})`,
  );
}

async function hide(view: Bun.WebView) {
  const target = z
    .object({ targetId: z.string() })
    .parse(await view.cdp("Target.createTarget", { url: "about:blank", background: false }));
  await waitFor(view, "document.visibilityState==='hidden'");
  return async () => {
    await view.cdp("Target.closeTarget", { targetId: target.targetId });
    await view.cdp("Page.bringToFront");
    await waitFor(view, "document.visibilityState==='visible'");
  };
}

export async function assertStatus(
  view: Bun.WebView,
  fixture: {
    config: (overrides?: object) => object;
    deniedOrigin: string;
    calls: () => number;
    paths(): string[];
    state(value: string): void;
    release(): void;
  },
  artifacts: string,
) {
  const { config, deniedOrigin, calls } = fixture;
  await waitFor(view, "typeof window.homeControlFixture==='object'");
  expect(calls()).toBe(0);
  expect(await view.evaluate("document.body.textContent.includes('Not configured')")).toBe(false);
  await view.click("nav a:nth-child(2)");
  await waitFor(view, "document.body.textContent.includes('Not configured')");
  expect(calls()).toBe(0);
  let preflights = 0;
  view.addEventListener("Network.requestWillBeSent", (event) => {
    const request = z
      .object({ data: z.object({ request: z.object({ method: z.string() }) }) })
      .parse(event);
    if (request.data.request.method === "OPTIONS") preflights += 1;
  });
  await view.evaluate(`window.homeControlFixture.configure(${JSON.stringify(config())})`);
  await waitFor(view, "document.body.textContent.includes('synthetic idle')");
  expect(calls()).toBe(1);
  expect(preflights > 0).toBe(true);
  expect(
    await view.evaluate(
      "document.querySelector('meta[http-equiv=\"Content-Security-Policy\"]').content",
    ),
  ).toContain("script-src 'self'");
  expect(
    await view.evaluate(
      "document.querySelectorAll('[aria-labelledby=\"settings-title\"] input').length",
    ),
  ).toBe(0);
  expect(await view.evaluate("document.querySelector('#app-search')!==null")).toBe(true);
  expect(
    await view.evaluate("document.querySelector('section button').getAttribute('aria-label')"),
  ).toBe("Refresh status");
  expect(await view.evaluate("document.querySelector('section button').textContent")).toBe(
    "Refresh status",
  );
  expect(
    await view.evaluate(
      "document.querySelector('section button [aria-hidden=true] svg').getAttribute('focusable')",
    ),
  ).toBe("false");
  const refreshTree = z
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
  expect(refreshTree.nodes).toContainEqual({
    ignored: false,
    role: { value: "button" },
    name: { value: "Refresh status" },
  });
  await Bun.write(`${artifacts}/configured.png`, await view.screenshot());
  await view.scrollTo("#search-only");
  await view.click("#search-only");
  await view.scrollTo("nav a");
  await view.click("nav a");
  await view.click("nav a:nth-child(2)");
  await waitFor(view, "document.body.textContent.includes('synthetic idle')");
  expect(calls()).toBe(1);
  const resumeFresh = await hide(view);
  await resumeFresh();
  await view.evaluate(
    "new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve(true))))",
  );
  expect(calls()).toBe(1);
  fixture.state("unavailable");
  await view.evaluate("window.homeControlFixture.stale()");
  await view.evaluate(
    "new Promise(resolve=>{document.dispatchEvent(new Event('visibilitychange'));requestAnimationFrame(()=>requestAnimationFrame(()=>resolve(true)))})",
  );
  expect(calls()).toBe(1);
  const resumeStale = await hide(view);
  await resumeStale();
  await waitFor(view, "document.body.textContent.includes('Unavailable')");
  expect(calls()).toBe(2);
  fixture.state("pending");
  await view.evaluate("document.querySelector('section button').focus()");
  await view.press("Enter");
  await waitFor(view, "document.querySelector('section button')?.disabled===true");
  expect(
    await view.evaluate("document.querySelector('section button').getAttribute('aria-busy')"),
  ).toBe("true");
  expect(
    await view.evaluate("document.querySelector('section button').getAttribute('aria-label')"),
  ).toBe("Refresh status");
  expect(await view.evaluate("document.body.textContent.includes('Refreshing status…')")).toBe(
    true,
  );
  await Bun.write(`${artifacts}/pending.png`, await view.screenshot());
  const resumePending = await hide(view);
  await waitFor(view, "document.querySelector('section button')?.disabled===false");
  fixture.release();
  await resumePending();
  await view.click("section button");
  await waitFor(view, "document.querySelector('section button')?.disabled===true");
  await view.click("nav a");
  await waitFor(view, "document.querySelector('h1')?.textContent==='Dune: Part Two'");
  expect(await view.evaluate("document.activeElement?.textContent.trim()")).toBe("Home");
  fixture.release();
  fixture.state("synthetic returned");
  await view.evaluate("window.homeControlFixture.stale()");
  await view.click("nav a:nth-child(2)");
  await waitFor(view, "document.body.textContent.includes('synthetic returned')");
  const beforeDenial = calls();
  await view.evaluate(
    `window.homeControlFixture.configure(${JSON.stringify(config({ credential: "desktop." + "z".repeat(32) }))})`,
  );
  await waitFor(view, "document.body.textContent.includes('Access rejected')");
  expect(calls()).toBe(beforeDenial);
  expect(await view.evaluate("document.body.textContent.includes('synthetic returned')")).toBe(
    false,
  );
  await Bun.write(`${artifacts}/rejected.png`, await view.screenshot());
  await view.evaluate(
    `window.homeControlFixture.configure(${JSON.stringify(config({ origin: deniedOrigin }))})`,
  );
  await waitFor(view, "document.body.textContent.includes('Status read failed')");
  expect(calls()).toBe(beforeDenial);
  expect(await view.evaluate("document.querySelector('section button').disabled")).toBe(false);
  expect(
    await view.evaluate("document.querySelector('section button').getAttribute('aria-label')"),
  ).toBe("Refresh status");
  await Bun.write(`${artifacts}/error.png`, await view.screenshot());
  await view.click("nav a");
  await waitFor(view, "document.querySelector('h1')?.textContent==='Dune: Part Two'");
  await view.click("nav a:nth-child(2)");
  await waitFor(view, "document.body.textContent.includes('Status read failed')");
  expect(calls()).toBe(beforeDenial);
  expect(
    await view.evaluate("JSON.stringify(window.homeControlFixture.keys()).includes('desktop')"),
  ).toBe(false);
  expect(
    await view.evaluate(
      "(()=>{try{window.homeControlFixture.configure({mode:'production'});return false}catch{return true}})()",
    ),
  ).toBe(true);
  await waitFor(view, "document.body.textContent.includes('Not configured')");
  expect(calls()).toBe(beforeDenial);
  await view.evaluate("window.homeControlFixture.configure(undefined)");
  await waitFor(view, "document.body.textContent.includes('Not configured')");
  expect(await view.evaluate("window.homeControlFixture.keys().length")).toBe(0);
  expect(await view.evaluate("window.homeControlFixture.violations")).toEqual([]);
  expect(fixture.paths()).toEqual(
    Array<string>(calls()).fill("/api/states/sensor.synthetic_desktop_status"),
  );
}

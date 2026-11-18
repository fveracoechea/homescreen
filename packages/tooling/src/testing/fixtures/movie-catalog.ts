import { expect } from "bun:test";
import type { BrowserScenario } from "../scenario";

async function waitFor(view: Bun.WebView, condition: string) {
  await view.evaluate(
    `new Promise((resolve,reject)=>{const end=Date.now()+3000;function check(){if(${condition})resolve(true);else if(Date.now()>end)reject(new Error('Missing catalog state: '+${JSON.stringify(condition)}));else requestAnimationFrame(check)}check()})`,
  );
}
async function activate(view: Bun.WebView, selector: string) {
  await view.evaluate(`document.querySelector(${JSON.stringify(selector)}).focus()`);
  await view.press("Enter");
}
export const scenarios = [
  {
    name: "movie-catalog-recovery",
    source: "apps/tv/src/development/movie-catalog.browser.tsx",
    async setup({ fileUrl, artifacts }) {
      return {
        url: fileUrl,
        async run(view) {
          await view.resize(1280, 720);
          await waitFor(view, "document.querySelectorAll('[aria-busy=true]').length===2");
          const loadingHeight: unknown = await view.evaluate(
            "document.querySelector('[aria-label=Discovery]').getBoundingClientRect().height",
          );
          await activate(view, '[data-nav-id="catalog-local"]');
          await waitFor(
            view,
            "document.body.textContent.includes('Local navigation remains usable.')",
          );
          await view.evaluate("document.querySelector('#favorite-name').focus()");
          await view.type("Catalog shortcut");
          await view.evaluate("document.querySelector('#favorite-app-id').focus()");
          await view.type("local.catalog");
          await activate(view, '[data-nav-id="favorite-add"]');
          await waitFor(view, "document.querySelector('h3')?.textContent==='Catalog shortcut'");
          await Bun.write(`${artifacts}/catalog-loading.png`, await view.screenshot());
          await activate(view, "#deliver");
          await waitFor(
            view,
            "document.querySelector('[role=alert]') && document.querySelector('[aria-label=Discovery]').textContent.includes('Star Wars')",
          );
          expect(
            await view.evaluate(
              "document.querySelector('[aria-label=Discovery]').getBoundingClientRect().height",
            ),
          ).toBe(loadingHeight);
          expect(await view.evaluate("document.querySelector('[role=alert]').textContent")).toBe(
            "Search is unavailable",
          );
          expect(await view.evaluate("document.body.textContent.includes('unsafe upstream')")).toBe(
            false,
          );
          await activate(view, '[aria-label="Remove Catalog shortcut"]');
          await waitFor(view, "document.querySelector('h3')===null");
          await activate(view, "[aria-label=Search] button");
          await waitFor(
            view,
            "document.querySelector('[aria-label=Search]').textContent.includes('Fight Club')",
          );
          await activate(view, "[aria-label=Search] button");
          await waitFor(
            view,
            "document.body.textContent.includes('Search refresh failed. Showing saved results.')",
          );
          expect(
            await view.evaluate(
              "document.querySelector('[aria-label=Search]').textContent.includes('Fight Club')",
            ),
          ).toBe(true);
          await activate(view, "[aria-label=Search] button");
          await waitFor(view, "!document.body.textContent.includes('Search refresh failed.')");
          await activate(view, '[data-nav-id="catalog-home"]');
          await waitFor(
            view,
            "document.body.textContent.includes('Local favorites do not depend on catalog data.')",
          );
          expect(
            await view.evaluate(
              "performance.getEntriesByType('resource').filter(entry=>/^https?:/.test(entry.name)).length",
            ),
          ).toBe(0);
          expect(await view.evaluate("navigator.serviceWorker?.controller==null")).toBe(true);
          await Bun.write(`${artifacts}/catalog-recovered.png`, await view.screenshot());
        },
        stop() {},
      };
    },
  },
] satisfies readonly BrowserScenario[];

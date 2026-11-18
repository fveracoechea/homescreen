import { expect } from "bun:test";
import type { BrowserScenario } from "../scenario";

async function waitFor(view: Bun.WebView, condition: string) {
  await view.evaluate(
    `new Promise((resolve,reject)=>{const end=Date.now()+2500;function check(){if(${condition})resolve(true);else if(Date.now()>end)reject(new Error('Missing favorites state: '+${JSON.stringify(condition)}));else requestAnimationFrame(check)}check()})`,
  );
}
async function click(view: Bun.WebView, selector: string) {
  await view.evaluate(`document.querySelector(${JSON.stringify(selector)}).focus()`);
  await view.press("Enter");
}
async function button(view: Bun.WebView, name: string) {
  await view.evaluate(
    `Array.from(document.querySelectorAll('button')).find(button=>button.textContent===${JSON.stringify(name)}).focus()`,
  );
  await view.press("Enter");
}
export const scenarios = [
  {
    name: "account-favorites-isolation",
    source: "apps/tv/src/development/favorites.browser.tsx",
    async setup({ fileUrl, artifacts }) {
      return {
        url: fileUrl,
        async run(view) {
          await view.resize(1280, 720);
          await waitFor(view, "document.body.textContent.includes('Loading favorite movies')");
          await click(view, "#deliver");
          await waitFor(view, "document.querySelector('[role=alert]')");
          expect(await view.evaluate("document.body.textContent.includes('unsafe upstream')")).toBe(
            false,
          );
          await button(view, "Retry favorite movies");
          await waitFor(view, "document.body.textContent.includes('Alice page 1')");
          await button(view, "Next favorites page");
          await waitFor(view, "document.body.textContent.includes('Alice page 2')");
          await Bun.write(`${artifacts}/favorites-page-two.png`, await view.screenshot());
          await button(view, "Next favorites page");
          await waitFor(
            view,
            "document.body.textContent.includes('No favorite movies on this page')",
          );
          await button(view, "Previous favorites page");
          await waitFor(view, "document.body.textContent.includes('Alice page 2')");
          await click(view, "#fail");
          await button(view, "Refresh favorite movies");
          await waitFor(view, "document.body.textContent.includes('Favorites refresh failed.')");
          expect(await view.evaluate("document.body.textContent.includes('Alice page 2')")).toBe(
            true,
          );
          await button(view, "Refresh favorite movies");
          await waitFor(view, "!document.body.textContent.includes('Favorites refresh failed.')");
          await click(view, "#delay");
          await button(view, "Refresh favorite movies");
          await waitFor(view, "document.querySelector('[aria-busy=true]')");
          await click(view, "#replace");
          await waitFor(view, "document.body.textContent.includes('Bob page 1')");
          expect(await view.evaluate("document.body.textContent.includes('Alice page')")).toBe(
            false,
          );
          await click(view, "#deliver");
          await click(view, "#logout");
          await waitFor(view, "document.body.textContent.includes('No mock account is signed in')");
          expect(await view.evaluate("/Alice page|Bob page/.test(document.body.textContent)")).toBe(
            false,
          );
          expect(await view.evaluate("navigator.serviceWorker?.controller == null")).toBe(true);
          expect(
            await view.evaluate(
              "performance.getEntriesByType('resource').filter(entry=>/^https?:/.test(entry.name)).length",
            ),
          ).toBe(0);
          await Bun.write(`${artifacts}/favorites-logged-out.png`, await view.screenshot());
        },
        stop() {},
      };
    },
  },
] satisfies readonly BrowserScenario[];

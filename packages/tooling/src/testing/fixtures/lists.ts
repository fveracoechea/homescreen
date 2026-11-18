import { expect } from "bun:test";
import type { BrowserScenario } from "../scenario";

async function waitFor(view: Bun.WebView, condition: string) {
  await view.evaluate(
    `new Promise((resolve,reject)=>{const end=Date.now()+2500;function check(){if(${condition})resolve(true);else if(Date.now()>end)reject(new Error('Missing list state: '+${JSON.stringify(condition)}));else requestAnimationFrame(check)}check()})`,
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
    name: "list-read-write",
    source: "apps/tv/src/development/lists.browser.tsx",
    async setup({ fileUrl, artifacts }) {
      return {
        url: fileUrl,
        async run(view) {
          await view.resize(1280, 720);
          await waitFor(view, "document.body.textContent.includes('Loading list')");
          await click(view, "#deliver");
          await waitFor(view, "document.querySelector('[role=alert]')");
          expect(await view.evaluate("document.body.textContent.includes('unsafe upstream')")).toBe(
            false,
          );
          await button(view, "Retry list");
          await waitFor(view, "document.body.textContent.includes('Alice list page 1')");
          await click(view, "#reject-write");
          await button(view, "Add mock movie");
          await waitFor(view, "document.body.textContent.includes('List update failed.')");
          expect(
            await view.evaluate(
              "document.body.textContent.includes('Alice list page 1')&&!document.body.textContent.includes('Items added')",
            ),
          ).toBe(true);
          await click(view, "#malformed-write");
          await button(view, "Add mock movie");
          await waitFor(
            view,
            "!document.body.textContent.includes('Adding item')&&document.body.textContent.includes('List update failed.')",
          );
          expect(await view.evaluate("!document.body.textContent.includes('Items added')")).toBe(
            true,
          );
          await click(view, "#delay");
          await button(view, "Add mock movie");
          await waitFor(view, "document.body.textContent.includes('Adding item')");
          expect(
            await view.evaluate(
              "Array.from(document.querySelectorAll('button')).find(button=>button.textContent==='Add mock movie').disabled",
            ),
          ).toBe(true);
          await click(view, "#deliver");
          await waitFor(
            view,
            "document.body.textContent.includes('Alice added movie')&&document.body.textContent.includes('Items added')",
          );
          await Bun.write(`${artifacts}/list-updated.png`, await view.screenshot());
          await click(view, "#fail-read");
          await button(view, "Refresh list");
          await waitFor(view, "document.body.textContent.includes('List refresh failed.')");
          expect(
            await view.evaluate("document.body.textContent.includes('Alice added movie')"),
          ).toBe(true);
          await button(view, "Refresh list");
          await waitFor(view, "!document.body.textContent.includes('List refresh failed.')");
          await button(view, "Next list page");
          await waitFor(view, "document.body.textContent.includes('Alice list page 2')");
          await button(view, "Next list page");
          await waitFor(view, "document.body.textContent.includes('No items on this page')");
          await click(view, "#replace");
          await waitFor(view, "document.body.textContent.includes('Bob list page 1')");
          expect(
            await view.evaluate(
              "!document.body.textContent.includes('Alice added movie')&&!document.body.textContent.includes('Items added')",
            ),
          ).toBe(true);
          await click(view, "#logout");
          await waitFor(view, "document.body.textContent.includes('No mock account is signed in')");
          expect(
            await view.evaluate("!/Alice list|Bob list/.test(document.body.textContent)"),
          ).toBe(true);
          expect(await view.evaluate("navigator.serviceWorker?.controller == null")).toBe(true);
          expect(
            await view.evaluate(
              "performance.getEntriesByType('resource').filter(entry=>/^https?:/.test(entry.name)).length",
            ),
          ).toBe(0);
          await Bun.write(`${artifacts}/list-logged-out.png`, await view.screenshot());
        },
        stop() {},
      };
    },
  },
] satisfies readonly BrowserScenario[];

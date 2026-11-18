import { expect } from "bun:test";
import type { BrowserScenario } from "../scenario";

async function waitFor(view: Bun.WebView, condition: string) {
  await view.evaluate(
    `new Promise((resolve,reject)=>{const end=Date.now()+2500;function check(){if(${condition})resolve(true);else if(Date.now()>end)reject(new Error('Missing v4 state: '+${JSON.stringify(condition)}));else requestAnimationFrame(check)}check()})`,
  );
}
async function click(view: Bun.WebView, label: string) {
  await view.evaluate(
    `Array.from(document.querySelectorAll('button')).find(button=>button.textContent===${JSON.stringify(label)}).focus()`,
  );
  await view.press("Enter");
}
export const scenarios = [
  {
    name: "account-v4-lists-recovery",
    source: "apps/tv/src/development/account-lists.browser.tsx",
    async setup({ fileUrl, artifacts }) {
      return {
        url: fileUrl,
        async run(view) {
          await view.resize(1280, 720);
          await waitFor(view, "document.body.textContent.includes('Loading personalized data')");
          const loadingHeight: unknown = await view.evaluate(
            "document.querySelector('[aria-label=\"Mock personalized data\"]').getBoundingClientRect().height",
          );
          await Bun.write(`${artifacts}/v4-skeleton.png`, await view.screenshot());
          await view.evaluate("document.querySelector('[data-nav-id=v4-home]').focus()");
          await view.press("ArrowRight");
          expect(await view.evaluate("document.activeElement.dataset.navId")).toBe("v4-local");
          await view.press("Enter");
          await waitFor(
            view,
            "document.body.textContent.includes('Local navigation remains usable.')",
          );
          await view.evaluate("document.querySelector('#favorite-name').focus()");
          await view.type("Local shortcut");
          await view.evaluate("document.querySelector('#favorite-app-id').focus()");
          await view.type("local.example");
          await view.evaluate("document.querySelector('[data-nav-id=favorite-add]').focus()");
          await view.press("Enter");
          await waitFor(view, "document.querySelector('h3')?.textContent==='Local shortcut'");
          await click(view, "Deliver mock response");
          await waitFor(
            view,
            "document.body.textContent.includes('Personalized data is unavailable')",
          );
          expect(await view.evaluate("document.body.textContent.includes('unsafe upstream')")).toBe(
            false,
          );
          await click(view, "Retry personalized data");
          await waitFor(view, "document.body.textContent.includes('Alice recommendation')");
          expect(
            await view.evaluate(
              "document.querySelector('[aria-label=\"Mock personalized data\"]').getBoundingClientRect().height",
            ),
          ).toBe(loadingHeight);
          await click(view, "Refresh recommendations");
          await waitFor(
            view,
            "document.body.textContent.includes('Recommendation refresh failed. Showing saved data.')",
          );
          expect(
            await view.evaluate("document.body.textContent.includes('Alice recommendation')"),
          ).toBe(true);
          await Bun.write(`${artifacts}/v4-stale-data.png`, await view.screenshot());
          await click(view, "Refresh recommendations");
          await waitFor(
            view,
            "!document.body.textContent.includes('Recommendation refresh failed.')",
          );
          await click(view, "Update mock comment");
          await waitFor(
            view,
            "document.body.textContent.includes('List update was not confirmed. Saved data remains.')",
          );
          expect(await view.evaluate("document.body.textContent.includes('Saved movie')")).toBe(
            true,
          );
          expect(
            await view.evaluate("document.body.textContent.includes('Mock comment updated')"),
          ).toBe(false);
          await click(view, "Update mock comment");
          await waitFor(
            view,
            "document.body.textContent.includes('Comment saved') && document.body.textContent.includes('Mock comment updated')",
          );
          await click(view, "Clear mock list");
          await waitFor(
            view,
            "document.body.textContent.includes('List clear failed. Saved data remains.')",
          );
          expect(await view.evaluate("document.body.textContent.includes('Saved movie')")).toBe(
            true,
          );
          expect(
            await view.evaluate("document.body.textContent.includes('Mock list cleared')"),
          ).toBe(false);
          expect(
            await view.evaluate("document.body.textContent.includes('unsafe destructive')"),
          ).toBe(false);
          await click(view, "Clear mock list");
          await waitFor(
            view,
            "document.body.textContent.includes('List is empty') && document.body.textContent.includes('Mock list cleared')",
          );
          await Bun.write(`${artifacts}/v4-confirmed-actions.png`, await view.screenshot());
          await click(view, "Use mock Bob");
          await waitFor(
            view,
            "document.body.textContent.includes('Bob recommendation') && document.body.textContent.includes('Bob list')",
          );
          expect(
            await view.evaluate("document.body.textContent.includes('Alice recommendation')"),
          ).toBe(false);
          expect(
            await view.evaluate("document.body.textContent.includes('Mock list cleared')"),
          ).toBe(false);
          await click(view, "Sign out mock account");
          await waitFor(view, "document.body.textContent.includes('No mock account is signed in')");
          expect(
            await view.evaluate("document.body.textContent.includes('Bob recommendation')"),
          ).toBe(false);
          expect(await view.evaluate("document.querySelector('h3')?.textContent")).toBe(
            "Local shortcut",
          );
          expect(
            await view.evaluate(
              "performance.getEntriesByType('resource').filter(entry=>/^https?:/.test(entry.name)).length",
            ),
          ).toBe(0);
          expect(await view.evaluate("navigator.serviceWorker?.controller==null")).toBe(true);
          await Bun.write(`${artifacts}/v4-signed-out.png`, await view.screenshot());
        },
        stop() {},
      };
    },
  },
] satisfies readonly BrowserScenario[];

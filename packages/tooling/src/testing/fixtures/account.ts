import { expect } from "bun:test";
import type { BrowserScenario } from "../scenario";

async function waitFor(view: Bun.WebView, condition: string) {
  await view.evaluate(
    `new Promise((resolve,reject)=>{const end=Date.now()+2500;function check(){if(${condition})resolve(true);else if(Date.now()>end)reject(new Error('Missing account state: '+${JSON.stringify(condition)}));else requestAnimationFrame(check)}check()})`,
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
    name: "account-session-recovery",
    source: "apps/tv/src/development/account.browser.tsx",
    async setup({ fileUrl, artifacts }) {
      const url = new URL(fileUrl);
      url.searchParams.set("route", "/recovery");
      return {
        url: url.href,
        async run(view) {
          await view.resize(1280, 720);
          await waitFor(view, "document.body.textContent.includes('Loading account details')");
          await Bun.write(`${artifacts}/account-skeleton.png`, await view.screenshot());
          await view.evaluate("document.querySelector('[data-nav-id=account-home]').focus()");
          await view.press("ArrowRight");
          expect(await view.evaluate("document.activeElement.dataset.navId")).toBe("account-local");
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
            "document.querySelector('[role=alert]')?.textContent==='Account details are unavailable'",
          );
          expect(await view.evaluate("document.body.textContent.includes('unsafe upstream')")).toBe(
            false,
          );
          await Bun.write(`${artifacts}/account-local-failure.png`, await view.screenshot());
          await view.evaluate(
            "document.querySelector('[aria-label=\"Remove Local shortcut\"]').focus()",
          );
          await view.press("Enter");
          await waitFor(view, "document.querySelector('h3')===null");
          await click(view, "Retry account details");
          await waitFor(view, "document.querySelector('h2')?.textContent==='Alice'");
          await click(view, "Refresh account details");
          await waitFor(
            view,
            "document.body.textContent.includes('Account refresh failed. Showing saved details.')",
          );
          expect(await view.evaluate("document.querySelector('h2').textContent")).toBe("Alice");
          await Bun.write(
            `${artifacts}/account-saved-refresh-failure.png`,
            await view.screenshot(),
          );
          await click(view, "Refresh account details");
          await waitFor(view, "!document.body.textContent.includes('Account refresh failed.')");
          await click(view, "Add mock favorite");
          await waitFor(view, "document.body.textContent.includes('Mock favorite updated')");
          await click(view, "Use mock Bob");
          await waitFor(view, "document.querySelector('h2')?.textContent==='Bob'");
          expect(await view.evaluate("document.body.textContent.includes('Alice')")).toBe(false);
          await click(view, "Sign out mock account");
          await waitFor(view, "document.body.textContent.includes('No mock account is signed in')");
          expect(
            await view.evaluate(
              "document.querySelector('[aria-label=\"Account details\"] h2')===null",
            ),
          ).toBe(true);
          expect(
            await view.evaluate(
              "performance.getEntriesByType('resource').filter(entry=>/^https?:/.test(entry.name)).length",
            ),
          ).toBe(0);
          expect(await view.evaluate("navigator.serviceWorker?.controller==null")).toBe(true);
          await Bun.write(`${artifacts}/account-signed-out.png`, await view.screenshot());
        },
        stop() {},
      };
    },
  },
] satisfies readonly BrowserScenario[];

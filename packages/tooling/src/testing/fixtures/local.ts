import { expect } from "bun:test";
import type { BrowserScenario } from "../scenario";

export const scenarios = [
  {
    name: "local-media",
    source: "apps/tv/src/development/local.browser.tsx",
    async setup({ fileUrl, artifacts }) {
      return {
        url: fileUrl,
        async run(view) {
          await view.evaluate(
            `new Promise((resolve,reject)=>{const end=Date.now()+3000;function check(){if(document.querySelector('[aria-label="Preview movie favorites"]'))resolve(true);else if(Date.now()>end)reject(new Error('Missing local preview'));else requestAnimationFrame(check)}check()})`,
          );
          await view.click('[aria-label="Preview movie favorites"] button');
          expect(
            await view.evaluate(
              "document.querySelector('[aria-label=\"Preview movie favorites\"] button').getAttribute('aria-pressed')",
            ),
          ).toBe("false");
          await view.evaluate(
            "Array.from(document.querySelectorAll('button')).find(node=>node.textContent==='Add The Matrix').click()",
          );
          expect(
            await view.evaluate(
              "document.querySelectorAll('[aria-label=\"Preview watchlist\"] li').length",
            ),
          ).toBe(3);
          expect(
            await view.evaluate(
              "performance.getEntriesByType('resource').filter(entry=>/^https?:/.test(entry.name)).length",
            ),
          ).toBe(0);
          await Bun.write(`${artifacts}/local-media.png`, await view.screenshot());
        },
        stop() {},
      };
    },
  },
] satisfies readonly BrowserScenario[];

import { expect } from "bun:test";
import type { BrowserScenario } from "../scenario";

export const scenarios = [
  {
    name: "movie-selected-title",
    source: "src/development/movie.browser.tsx",
    async setup({ fileUrl, artifacts }) {
      return {
        url: fileUrl,
        async run(view) {
          await view.resize(1280, 720);
          await view.evaluate(
            "new Promise((resolve,reject)=>{const end=Date.now()+2500;function check(){if(document.querySelector('[aria-busy=true]'))resolve(true);else if(Date.now()>end)reject(new Error('Missing movie skeleton'));else requestAnimationFrame(check)}check()})",
          );
          expect(await view.evaluate("document.querySelector('output')?.textContent")).toContain(
            "Loading movie details",
          );
          expect(await view.evaluate("document.querySelector('h2')===null")).toBe(true);
          expect(await view.evaluate("navigator.serviceWorker?.controller == null")).toBe(true);
          await Bun.write(`${artifacts}/movie-skeleton.png`, await view.screenshot());
          await view.press("Tab");
          expect(await view.evaluate("document.activeElement?.textContent")).toContain(
            "Deliver mock response",
          );
          await view.press("Enter");
          await view.evaluate(
            "new Promise((resolve,reject)=>{const end=Date.now()+2500;function check(){if(document.querySelector('h2')?.textContent==='Star Wars')resolve(true);else if(Date.now()>end)reject(new Error('Missing selected movie title'));else requestAnimationFrame(check)}check()})",
          );
          expect(await view.evaluate("document.querySelector('h2')?.textContent")).toBe(
            "Star Wars",
          );
          expect(await view.evaluate("document.querySelector('[aria-busy=true]')===null")).toBe(
            true,
          );
          expect(
            await view.evaluate(
              "performance.getEntriesByType('resource').filter(entry => /^https?:/.test(entry.name)).length",
            ),
          ).toBe(0);
          await Bun.write(`${artifacts}/movie-selected.png`, await view.screenshot());
        },
        stop() {},
      };
    },
  },
] satisfies readonly BrowserScenario[];

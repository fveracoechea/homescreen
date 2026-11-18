import { expect } from "bun:test";
import type { BrowserScenario } from "../scenario";

async function waitFor(view: Bun.WebView, condition: string) {
  await view.evaluate(
    `new Promise((resolve,reject)=>{const end=Date.now()+2500;function check(){if(${condition})resolve(true);else if(Date.now()>end)reject(new Error('Missing movie recovery state: '+${JSON.stringify(condition)}));else requestAnimationFrame(check)}check()})`,
  );
}

async function focus(view: Bun.WebView, selector: string) {
  await view.evaluate(`document.querySelector(${JSON.stringify(selector)}).focus()`);
}

export const scenarios = [
  {
    name: "movie-failure-recovery",
    source: "apps/tv/src/development/movie.browser.tsx",
    async setup({ fileUrl, artifacts }) {
      const url = new URL(fileUrl);
      url.searchParams.set("route", "/recovery");
      return {
        url: url.href,
        async run(view) {
          await view.resize(1280, 720);
          await waitFor(view, "document.querySelector('[aria-busy=true]')");
          await focus(view, '[data-nav-id="movie-home"]');
          await view.press("ArrowRight");
          expect(await view.evaluate("document.activeElement.dataset.navId")).toBe("movie-local");
          await view.press("Enter");
          await waitFor(
            view,
            "document.body.textContent.includes('Local navigation remains usable.')",
          );
          await focus(view, "#favorite-name");
          await view.type("Local shortcut");
          await focus(view, "#favorite-app-id");
          await view.type("local.example");
          await focus(view, '[data-nav-id="favorite-add"]');
          await view.press("Enter");
          await waitFor(view, "document.querySelector('h3')?.textContent==='Local shortcut'");
          await focus(view, "main button");
          await view.press("Enter");
          await waitFor(view, "document.querySelector('[role=alert]')");
          expect(await view.evaluate("document.querySelector('[role=alert]').textContent")).toBe(
            "Movie details are unavailable",
          );
          expect(await view.evaluate("document.body.textContent.includes('unsafe upstream')")).toBe(
            false,
          );
          await Bun.write(`${artifacts}/movie-local-failure.png`, await view.screenshot());
          await focus(view, '[aria-label="Remove Local shortcut"]');
          await view.press("Enter");
          await waitFor(view, "document.querySelector('h3')===null");
          await focus(view, '[data-nav-id="movie-home"]');
          await view.press("Enter");
          await waitFor(
            view,
            "document.body.textContent.includes('Local favorites do not depend')",
          );
          await focus(view, '[aria-label="Movie details"] button');
          await view.press("Enter");
          await waitFor(
            view,
            "document.querySelector('[aria-label=\"Movie details\"] h2')?.textContent==='Star Wars'",
          );
          await focus(view, '[aria-label="Movie details"] button');
          await view.press("Enter");
          await waitFor(
            view,
            "document.body.textContent.includes('Movie refresh failed. Showing saved details.')",
          );
          expect(
            await view.evaluate(
              "document.querySelector('[aria-label=\"Movie details\"] h2').textContent",
            ),
          ).toBe("Star Wars");
          expect(await view.evaluate("document.querySelector('[role=alert]')===null")).toBe(true);
          await focus(view, '[data-nav-id="movie-local"]');
          await view.press("Enter");
          await waitFor(
            view,
            "document.body.textContent.includes('Local navigation remains usable.')",
          );
          await Bun.write(`${artifacts}/movie-saved-refresh-failure.png`, await view.screenshot());
          await focus(view, '[aria-label="Movie details"] button');
          await view.press("Enter");
          await waitFor(view, "!document.body.textContent.includes('Movie refresh failed.')");
          expect(
            await view.evaluate(
              "document.querySelector('[aria-label=\"Movie details\"] h2').textContent",
            ),
          ).toBe("Star Wars");
          expect(
            await view.evaluate(
              "performance.getEntriesByType('resource').filter(entry => /^https?:/.test(entry.name)).length",
            ),
          ).toBe(0);
          expect(await view.evaluate("navigator.serviceWorker?.controller == null")).toBe(true);
        },
        stop() {},
      };
    },
  },
  {
    name: "movie-selected-title",
    source: "apps/tv/src/development/movie.browser.tsx",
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

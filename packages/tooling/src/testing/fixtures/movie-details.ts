import { expect } from "bun:test";
import type { BrowserScenario } from "../scenario";
import { assertDetails, assertCollections } from "./movie-details.scenarios";
import { serveMediaFixture } from "../media-server";

export const scenarios = [
  ...[
    {
      name: "movie-details-empty-videos",
      route: "/movies/1813355",
      headingId: "videos-heading",
      title: null,
    },
    {
      name: "movie-details-empty-watch-options",
      route: "/movies/1003596",
      headingId: "watch-heading",
      title: "No watch options listed",
    },
  ].map((empty): BrowserScenario => ({
    name: empty.name,
    source: "apps/tv/src/testing/navigation.browser.tsx",
    async setup({ fileUrl, artifacts }) {
      const fixture = serveMediaFixture({ fileUrl });
      const url = new URL(fixture.url);
      url.searchParams.set("route", empty.route);
      return {
        url: url.href,
        stop: () => fixture.stop(),
        async run(view) {
          await view.resize(1920, 1080);
          await view.evaluate(
            "new Promise((resolve,reject)=>{const end=Date.now()+2500;function check(){if(document.querySelector('#film-title'))resolve(true);else if(Date.now()>end)reject(new Error('Missing film'));else requestAnimationFrame(check)}check()})",
          );
          const section = `document.querySelector('#${empty.headingId}').closest('section')`;
          if (empty.title === null) {
            expect(await view.evaluate(`document.querySelector('#${empty.headingId}')`)).toBeNull();
            expect(
              await view.evaluate("document.querySelector('#watch-heading').textContent"),
            ).toBe("Where to watch");
            return;
          }
          expect(await view.evaluate(`${section}.querySelector('h3').textContent`)).toBe(
            empty.title,
          );
          expect(
            await view.evaluate(
              `${section}.querySelector('h3').parentElement.parentElement.getBoundingClientRect().height>=192`,
            ),
          ).toBe(true);
          expect(
            await view.evaluate(
              `${section}.querySelector('svg').closest('[aria-hidden=true]')!==null`,
            ),
          ).toBe(true);
          await view.scrollTo(`#${empty.headingId}`);
          await Bun.write(`${artifacts}/empty-desktop.png`, await view.screenshot());
          await view.resize(2560, 1440);
          await view.evaluate(
            "new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))",
          );
          expect(await view.evaluate("document.documentElement.scrollWidth<=innerWidth")).toBe(
            true,
          );
          await view.scrollTo(`#${empty.headingId}`);
          await Bun.write(`${artifacts}/empty-2560.png`, await view.screenshot());
        },
      };
    },
  })),
  ...[
    { name: "movie-details-1920", width: 1920, height: 1080 },
    { name: "movie-details-2560", width: 2560, height: 1440 },
    { name: "movie-details-3840", width: 3840, height: 2160 },
  ].map((viewport): BrowserScenario => ({
    name: viewport.name,
    source: "apps/tv/src/testing/navigation.browser.tsx",
    async setup(input) {
      return {
        ...serveMediaFixture({ fileUrl: input.fileUrl }),
        run: (view) => assertDetails({ view, artifacts: input.artifacts, ...viewport }),
      };
    },
  })),
  {
    name: "media-collections",
    source: "apps/tv/src/testing/navigation.browser.tsx",
    async setup(input) {
      return {
        ...serveMediaFixture({ fileUrl: input.fileUrl }),
        run: (view) => assertCollections(view, input.artifacts),
      };
    },
  },
] satisfies readonly BrowserScenario[];
